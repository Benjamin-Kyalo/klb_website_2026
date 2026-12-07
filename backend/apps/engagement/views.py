from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import filters, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.permissions import ModulePermission
from apps.catalogue.models import Book
from apps.content.views import AdminActivityMixin

from .models import AvailabilityAlert, BookReview, DigitalPublication, Event, EventRegistration, PublicRequest
from .serializers import (
    AvailabilityAlertAdminSerializer,
    AvailabilityAlertSerializer,
    BookReviewAdminSerializer,
    DigitalPublicationSerializer,
    EventRegistrationSerializer,
    EventSerializer,
    EventSignupSerializer,
    PublicBookReviewSerializer,
    PublicDigitalPublicationSerializer,
    PublicRequestAdminSerializer,
    PublicRequestSerializer,
)


def public_feature_flags():
    email_ready = bool(
        getattr(settings, "EMAIL_HOST", "")
        and "smtp" in str(getattr(settings, "EMAIL_BACKEND", "")).lower()
    )
    return {
        "readingLists": True,
        "bookPreviews": True,
        "bulkQuoteRequests": True,
        "teachingMaterials": True,
        "digitalArchive": True,
        "availabilityAlerts": bool(getattr(settings, "AVAILABILITY_ALERTS_ENABLED", False) and email_ready),
        "enquiryTracking": True,
        "bookReviews": bool(getattr(settings, "PUBLIC_REVIEWS_ENABLED", False)),
        "events": bool(getattr(settings, "PUBLIC_EVENTS_ENABLED", False)),
        "eventRegistration": bool(
            getattr(settings, "PUBLIC_EVENTS_ENABLED", False)
            and getattr(settings, "EVENT_REGISTRATION_ENABLED", False)
        ),
        "manuscriptRequests": bool(getattr(settings, "MANUSCRIPT_REQUESTS_ENABLED", False)),
        "permissionsRequests": bool(getattr(settings, "PERMISSIONS_REQUESTS_ENABLED", False)),
    }


class PublicFeatureFlagsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(public_feature_flags())


class DigitalPublicationListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        rows = DigitalPublication.objects.filter(is_published=True, rights_confirmed=True)
        category = request.query_params.get("category")
        if category:
            rows = rows.filter(category__iexact=category)
        return Response(PublicDigitalPublicationSerializer(rows, many=True).data)


class PublicEventListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        if not getattr(settings, "PUBLIC_EVENTS_ENABLED", False):
            return Response({"detail": "Events are not currently available."}, status=status.HTTP_404_NOT_FOUND)
        rows = Event.objects.filter(is_published=True)
        return Response(EventSerializer(rows, many=True).data)


class EventSignupView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "event_signup"

    def post(self, request, event_id):
        if not (getattr(settings, "PUBLIC_EVENTS_ENABLED", False) and getattr(settings, "EVENT_REGISTRATION_ENABLED", False)):
            return Response({"detail": "Event registration is not currently available."}, status=status.HTTP_404_NOT_FOUND)
        event = get_object_or_404(Event, pk=event_id, is_published=True, registration_open=True)
        serializer = EventSignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        registration = serializer.save(event=event)
        return Response(
            {"detail": "Your registration request has been received.", "registration_id": registration.pk},
            status=status.HTTP_201_CREATED,
        )


class PublicBookReviewsView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "book_review"

    def get(self, request, slug):
        if not getattr(settings, "PUBLIC_REVIEWS_ENABLED", False):
            return Response({"detail": "Reader reviews are not currently available."}, status=status.HTTP_404_NOT_FOUND)
        book = get_object_or_404(Book, slug=slug, is_published=True)
        rows = BookReview.objects.filter(book=book, status=BookReview.Status.APPROVED)
        return Response(PublicBookReviewSerializer(rows, many=True).data)

    def post(self, request, slug):
        if not getattr(settings, "PUBLIC_REVIEWS_ENABLED", False):
            return Response({"detail": "Reader reviews are not currently available."}, status=status.HTTP_404_NOT_FOUND)
        book = get_object_or_404(Book, slug=slug, is_published=True)
        serializer = PublicBookReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = serializer.save(book=book, status=BookReview.Status.PENDING)
        return Response(
            {"detail": "Thank you. Your review has been sent for moderation.", "id": review.pk},
            status=status.HTTP_201_CREATED,
        )


class BookAvailabilityAlertView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "book_alert"

    def post(self, request, slug):
        if not public_feature_flags()["availabilityAlerts"]:
            return Response({"detail": "Availability alerts are not currently available."}, status=status.HTTP_404_NOT_FOUND)
        book = get_object_or_404(Book, slug=slug, is_published=True)
        if book.availability_status == "available":
            return Response({"detail": "This title is currently marked as available."}, status=status.HTTP_400_BAD_REQUEST)
        serializer = AvailabilityAlertSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        alert, created = AvailabilityAlert.objects.get_or_create(
            book=book,
            email=serializer.validated_data["email"],
        )
        detail = "We have recorded your alert request." if created else "This email is already registered for this title."
        return Response({"detail": detail}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class PublicRequestsView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_request"

    def post(self, request):
        serializer = PublicRequestSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        row = serializer.save()
        return Response(
            {
                "detail": "Your request has been received.",
                "tracking_token": str(row.tracking_token),
                "status_url": f"/request-status/{row.tracking_token}/",
            },
            status=status.HTTP_201_CREATED,
        )


class PublicRequestStatusView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, token):
        row = get_object_or_404(PublicRequest, tracking_token=token)
        return Response({"subject": row.subject, "status": row.status, "updated_at": row.updated_at})


class AdminFeatureViewSet(AdminActivityMixin, viewsets.ModelViewSet):
    permission_classes = [ModulePermission]
    permission_module = "engagement"
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]


class AdminDigitalPublicationViewSet(AdminFeatureViewSet):
    queryset = DigitalPublication.objects.select_related("book").all()
    serializer_class = DigitalPublicationSerializer
    search_fields = ["title", "description", "category", "book__title"]


class AdminEventViewSet(AdminFeatureViewSet):
    queryset = Event.objects.all()
    serializer_class = EventSerializer
    search_fields = ["title", "summary", "location"]


class AdminEventRegistrationViewSet(AdminFeatureViewSet):
    queryset = EventRegistration.objects.select_related("event").all()
    serializer_class = EventRegistrationSerializer
    http_method_names = ["get", "patch", "head", "options"]
    search_fields = ["name", "email", "organisation", "event__title"]


class AdminBookReviewViewSet(AdminFeatureViewSet):
    queryset = BookReview.objects.select_related("book").all()
    serializer_class = BookReviewAdminSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]
    search_fields = ["name", "title", "body", "book__title"]


class AdminAvailabilityAlertViewSet(AdminFeatureViewSet):
    queryset = AvailabilityAlert.objects.select_related("book").all()
    serializer_class = AvailabilityAlertAdminSerializer
    http_method_names = ["get", "delete", "head", "options"]
    search_fields = ["email", "book__title"]


class AdminPublicRequestViewSet(AdminFeatureViewSet):
    queryset = PublicRequest.objects.select_related("book").all()
    serializer_class = PublicRequestAdminSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]
    search_fields = ["name", "email", "subject", "message", "request_type"]
