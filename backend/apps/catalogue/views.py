from django.contrib.postgres.search import SearchQuery, SearchRank
from django.db.models import Case, IntegerField, Q, Value, When
from rest_framework import filters, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Book
from .serializers import BookSerializer


class BookViewSet(viewsets.ReadOnlyModelViewSet):
    """Public catalogue. Supports search, filters and pagination."""

    serializer_class = BookSerializer
    lookup_field = "slug"
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ["title", "price", "created_at", "sort_order", "featured", "new_arrival"]
    ordering = ["-featured", "sort_order", "title"]

    def get_queryset(self):
        qs = Book.objects.filter(is_published=True)
        params = self.request.query_params

        category = params.get("category")
        if category:
            # ``categories`` is a JSON list. The native contains lookup is
            # PostgreSQL-only, so SQLite (tests, local previews) falls back to
            # a text match instead of raising NotSupportedError.
            from django.db import connection

            if connection.vendor == "postgresql":
                qs = qs.filter(
                    Q(category__iexact=category) | Q(categories__contains=[category])
                )
            else:
                qs = qs.filter(
                    Q(category__iexact=category) | Q(categories__icontains=category)
                )
        collection = params.get("collection")
        if collection:
            # Allow a short tab label such as "CBE" or "Secondary" to match
            # every grade/form collection that starts with it (for example
            # "CBE Grade 1", "Secondary Form 2").
            qs = qs.filter(collection__istartswith=collection)
        level = params.get("level")
        if level:
            qs = qs.filter(level__iexact=level)
        language = params.get("language")
        if language:
            qs = qs.filter(language__iexact=language)
        if params.get("featured") in {"1", "true"}:
            qs = qs.filter(featured=True)
        if params.get("new") in {"1", "true"}:
            qs = qs.filter(new_arrival=True)

        search = (params.get("q") or "").strip()
        if search:
            # PostgreSQL gets true full-text ranking. SQLite (tests, local
            # previews) falls back to case-insensitive term matching. The
            # choice is made from the connection vendor because the PostgreSQL
            # expression only fails when the queryset is evaluated.
            from django.db import connection

            if connection.vendor == "postgresql":
                search_query = SearchQuery(search, search_type="websearch")
                qs = qs.annotate(
                    rank=SearchRank("search_vector", search_query)
                ).filter(search_vector=search_query)
                if not params.get("ordering"):
                    qs = qs.order_by("-rank", "-featured", "sort_order", "title")
            else:
                terms = [term for term in search.split() if term]
                for term in terms:
                    qs = qs.filter(
                        Q(title__icontains=term)
                        | Q(subject__icontains=term)
                        | Q(description__icontains=term)
                        | Q(isbn__icontains=term)
                        | Q(category__icontains=term)
                    )

        return qs

    @action(detail=True, methods=["get"], url_path="related")
    def related(self, request, slug=None):
        """Return titles related by subject, level, category, then collection.

        The weighting keeps closer matches first without presenting the result
        as a personalised recommendation. Every title must share at least one
        verified attribute with the current book.
        """
        book = self.get_object()
        try:
            limit = min(max(int(request.query_params.get("limit", 4)), 1), 8)
        except (TypeError, ValueError):
            limit = 4

        relevance = None

        def add(condition, weight):
            nonlocal relevance
            expression = Case(
                When(condition, then=Value(weight)),
                default=Value(0),
                output_field=IntegerField(),
            )
            relevance = expression if relevance is None else relevance + expression

        if book.subject:
            add(Q(subject__iexact=book.subject), 8)
        if book.level:
            add(Q(level__iexact=book.level), 4)
        if book.category:
            add(Q(category__iexact=book.category), 2)
        if book.collection:
            add(Q(collection__iexact=book.collection), 1)

        if relevance is None:
            return Response([])

        related = (
            Book.objects.filter(is_published=True)
            .exclude(pk=book.pk)
            .annotate(relevance=relevance)
            .filter(relevance__gt=0)
            .order_by("-relevance", "-featured", "sort_order", "title")[:limit]
        )
        return Response(self.get_serializer(related, many=True).data)


class CatalogueFiltersView(APIView):
    """Facet values for the catalogue sidebar."""

    def get(self, request):
        base = Book.objects.filter(is_published=True)

        def values(field):
            return list(
                base.exclude(**{f"{field}": ""})
                .values_list(field, flat=True)
                .distinct()
                .order_by(field)
            )

        return Response(
            {
                "categories": values("category"),
                "collections": values("collection"),
                "levels": values("level"),
                "languages": values("language"),
                "subjects": values("subject"),
            }
        )
