from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import AvailabilityAlert


def notify_availability_alerts(book):
    """Send opt-in alerts only when the feature and SMTP are explicitly enabled."""
    if not getattr(settings, "AVAILABILITY_ALERTS_ENABLED", False):
        return 0
    if "smtp" not in str(getattr(settings, "EMAIL_BACKEND", "")).lower() or not getattr(settings, "EMAIL_HOST", ""):
        return 0
    alerts = AvailabilityAlert.objects.filter(book=book, notified_at__isnull=True)
    sent = 0
    for alert in alerts.iterator():
        try:
            result = send_mail(
                subject=f"Availability update: {book.title}",
                message=f"The KLB catalogue now marks {book.title} as available. Please check the catalogue for current details.",
                from_email=None,
                recipient_list=[alert.email],
                fail_silently=False,
            )
        except Exception:
            continue
        if result:
            alert.notified_at = timezone.now()
            alert.save(update_fields=["notified_at"])
            sent += 1
    return sent
