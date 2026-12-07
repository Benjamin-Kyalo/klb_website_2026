from rest_framework import serializers
from apps.catalogue.models import Book

from .models import Enquiry, Subscriber


class EnquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = Enquiry
        fields = [
            "id", "name", "email", "phone", "organisation", "enquiry_type",
            "subject", "message", "status", "internal_note", "created_at", "updated_at",
            "book_requests", "tracking_token",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "tracking_token"]

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Please enter your name.")
        return value

    def validate_subject(self, value):
        value = value.strip()
        if len(value) < 3:
            raise serializers.ValidationError("Please add a short subject.")
        return value

    def validate_message(self, value):
        value = value.strip()
        if len(value) < 10:
            raise serializers.ValidationError("Please add a little more detail (at least 10 characters).")
        if len(value) > 5000:
            raise serializers.ValidationError("Please keep your message under 5,000 characters.")
        return value


class PublicEnquirySerializer(EnquirySerializer):
    """Fields accepted from the public contact form (no status/note)."""

    class Meta(EnquirySerializer.Meta):
        fields = [
            "id", "name", "email", "phone", "organisation", "enquiry_type",
            "subject", "message", "created_at",
            "book_requests", "tracking_token",
        ]
        read_only_fields = ["id", "created_at", "tracking_token"]

    def validate_book_requests(self, value):
        if value in (None, ""):
            return []
        if not isinstance(value, list) or len(value) > 30:
            raise serializers.ValidationError("Include no more than 30 catalogue titles.")
        cleaned = []
        seen = set()
        for row in value:
            if not isinstance(row, dict):
                raise serializers.ValidationError("Each requested title must be a valid catalogue item.")
            slug = str(row.get("slug", "")).strip()
            try:
                quantity = int(row.get("quantity", 1))
            except (TypeError, ValueError):
                quantity = 0
            if not slug or quantity < 1 or quantity > 10000:
                raise serializers.ValidationError("Each title needs a valid catalogue entry and quantity.")
            if slug in seen:
                raise serializers.ValidationError("A title can only appear once in the request.")
            seen.add(slug)
            try:
                book = Book.objects.get(slug=slug, is_published=True)
            except Book.DoesNotExist:
                raise serializers.ValidationError("One of the selected titles is no longer in the catalogue.")
            cleaned.append({"slug": book.slug, "title": book.title, "isbn": book.isbn, "quantity": quantity})
        return cleaned


class SubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subscriber
        fields = ["id", "email", "is_active", "created_at"]
        read_only_fields = ["id", "created_at"]
        extra_kwargs = {"email": {"validators": []}}

    def validate_email(self, value):
        return value.strip().lower()

    def create(self, validated_data):
        email = validated_data["email"]
        subscriber, created = Subscriber.objects.get_or_create(
            email__iexact=email,
            defaults={"email": email},
        )
        if not created and not subscriber.is_active:
            subscriber.is_active = True
            subscriber.save(update_fields=["is_active"])
            self.was_created = True
        elif not created and subscriber.is_active:
            self.was_created = False
            self.already_subscribed = True
        else:
            self.was_created = True
            self.already_subscribed = False
        return subscriber
