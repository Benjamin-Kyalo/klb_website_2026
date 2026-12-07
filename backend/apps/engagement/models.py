import uuid

from django.db import models
from django.utils.text import slugify

from apps.catalogue.models import Book


class DigitalPublication(models.Model):
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=180, unique=True, blank=True)
    description = models.TextField(blank=True)
    publication_year = models.PositiveSmallIntegerField(null=True, blank=True)
    category = models.CharField(max_length=120, blank=True)
    cover_image = models.CharField(max_length=500, blank=True)
    file_url = models.CharField(max_length=500, blank=True)
    book = models.ForeignKey(Book, null=True, blank=True, on_delete=models.SET_NULL, related_name="digital_publications")
    rights_confirmed = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-publication_year", "title"]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.title)[:180] or "publication"
            self.slug = base
            suffix = 2
            while DigitalPublication.objects.exclude(pk=self.pk).filter(slug=self.slug).exists():
                ending = f"-{suffix}"
                self.slug = f"{base[:180-len(ending)]}{ending}"
                suffix += 1
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class Event(models.Model):
    title = models.CharField(max_length=255)
    summary = models.CharField(max_length=500, blank=True)
    description = models.TextField(blank=True)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    location = models.CharField(max_length=255, blank=True)
    registration_open = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["starts_at", "title"]

    def __str__(self):
        return self.title


class EventRegistration(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "New"
        CONFIRMED = "confirmed", "Confirmed"
        WAITLISTED = "waitlisted", "Waitlisted"
        CANCELLED = "cancelled", "Cancelled"

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="registrations")
    name = models.CharField(max_length=150)
    email = models.EmailField()
    organisation = models.CharField(max_length=180, blank=True)
    phone = models.CharField(max_length=60, blank=True)
    notes = models.CharField(max_length=500, blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NEW)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} - {self.event.title}"


class BookReview(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="reader_reviews")
    name = models.CharField(max_length=100)
    email = models.EmailField(blank=True)
    rating = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=160, blank=True)
    body = models.TextField(max_length=2000)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.book.title}: {self.rating}/5"


class AvailabilityAlert(models.Model):
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="availability_alerts")
    email = models.EmailField()
    created_at = models.DateTimeField(auto_now_add=True)
    notified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["book", "email"], name="unique_book_availability_alert")]

    def __str__(self):
        return f"{self.email}: {self.book.title}"


class PublicRequest(models.Model):
    class RequestType(models.TextChoices):
        MANUSCRIPT = "manuscript", "Manuscript submission enquiry"
        PERMISSIONS = "permissions", "Permissions enquiry"

    class Status(models.TextChoices):
        NEW = "new", "New"
        IN_PROGRESS = "in_progress", "In progress"
        CLOSED = "closed", "Closed"

    request_type = models.CharField(max_length=16, choices=RequestType.choices)
    name = models.CharField(max_length=150)
    email = models.EmailField()
    organisation = models.CharField(max_length=180, blank=True)
    subject = models.CharField(max_length=200)
    message = models.TextField(max_length=5000)
    reference_url = models.URLField(max_length=500, blank=True)
    book = models.ForeignKey(Book, null=True, blank=True, on_delete=models.SET_NULL, related_name="public_requests")
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NEW)
    tracking_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_request_type_display()}: {self.subject}"
