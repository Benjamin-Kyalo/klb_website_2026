from rest_framework import serializers

from apps.catalogue.models import Book

from .models import (
    AvailabilityAlert,
    BookReview,
    DigitalPublication,
    Event,
    EventRegistration,
    PublicRequest,
)


class DigitalPublicationSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source="book.title", read_only=True, default="")

    class Meta:
        model = DigitalPublication
        fields = "__all__"
        read_only_fields = ["id", "created_at"]

    def validate(self, attrs):
        rights = attrs.get("rights_confirmed", getattr(self.instance, "rights_confirmed", False))
        published = attrs.get("is_published", getattr(self.instance, "is_published", False))
        if published and not rights:
            raise serializers.ValidationError({"rights_confirmed": "Confirm publication rights before publishing this archive item."})
        return attrs

    def validate_file_url(self, value):
        return validate_public_file_url(value)

    def validate_cover_image(self, value):
        return validate_public_file_url(value)


class PublicDigitalPublicationSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source="book.title", read_only=True, default="")

    class Meta:
        model = DigitalPublication
        fields = ["id", "title", "slug", "description", "publication_year", "category", "cover_image", "file_url", "book_title"]


class EventSerializer(serializers.ModelSerializer):
    registration_count = serializers.IntegerField(source="registrations.count", read_only=True)

    class Meta:
        model = Event
        fields = "__all__"
        read_only_fields = ["id", "created_at", "registration_count"]

    def validate(self, attrs):
        starts = attrs.get("starts_at", getattr(self.instance, "starts_at", None))
        ends = attrs.get("ends_at", getattr(self.instance, "ends_at", None))
        if starts and ends and ends < starts:
            raise serializers.ValidationError({"ends_at": "The end time must be after the start time."})
        return attrs


class EventRegistrationSerializer(serializers.ModelSerializer):
    event_title = serializers.CharField(source="event.title", read_only=True)

    class Meta:
        model = EventRegistration
        fields = "__all__"
        read_only_fields = ["id", "created_at"]


class EventSignupSerializer(serializers.ModelSerializer):
    class Meta:
        model = EventRegistration
        fields = ["name", "email", "organisation", "phone", "notes"]

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Enter your name.")
        return value

    def validate_email(self, value):
        return value.strip().lower()


class BookReviewAdminSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source="book.title", read_only=True)

    class Meta:
        model = BookReview
        fields = "__all__"
        read_only_fields = ["id", "created_at"]

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Choose a rating from 1 to 5.")
        return value


class PublicBookReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookReview
        fields = ["id", "name", "email", "rating", "title", "body", "created_at"]
        read_only_fields = ["id", "created_at"]
        extra_kwargs = {"email": {"write_only": True, "required": False}}

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Enter your name.")
        return value

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Choose a rating from 1 to 5.")
        return value

    def validate_body(self, value):
        value = value.strip()
        if len(value) < 10:
            raise serializers.ValidationError("Please add at least 10 characters.")
        return value


class AvailabilityAlertAdminSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source="book.title", read_only=True)

    class Meta:
        model = AvailabilityAlert
        fields = "__all__"
        read_only_fields = ["id", "created_at", "notified_at"]


class AvailabilityAlertSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        return value.strip().lower()


class PublicRequestAdminSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source="book.title", read_only=True, default="")

    class Meta:
        model = PublicRequest
        fields = "__all__"
        read_only_fields = ["id", "tracking_token", "created_at", "updated_at"]


class PublicRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = PublicRequest
        fields = [
            "request_type", "name", "email", "organisation", "subject", "message",
            "reference_url", "book", "tracking_token", "created_at",
        ]
        read_only_fields = ["tracking_token", "created_at"]
        extra_kwargs = {"book": {"required": False, "allow_null": True}}

    def validate(self, attrs):
        request_type = attrs.get("request_type")
        request = self.context.get("request")
        from django.conf import settings
        allowed = {
            "manuscript": getattr(settings, "MANUSCRIPT_REQUESTS_ENABLED", False),
            "permissions": getattr(settings, "PERMISSIONS_REQUESTS_ENABLED", False),
        }
        if not allowed.get(request_type, False):
            raise serializers.ValidationError({"request_type": "This request form is not currently available."})
        return attrs

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Enter your name.")
        return value

    def validate_email(self, value):
        return value.strip().lower()


def validate_public_file_url(value):
    value = (value or "").strip()
    if value and not (value.startswith("/media/") or value.startswith("/assets/") or value.startswith("https://")):
        raise serializers.ValidationError("Use an approved site media path or secure https link.")
    return value
