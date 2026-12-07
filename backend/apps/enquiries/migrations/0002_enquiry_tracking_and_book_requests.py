import uuid

from django.db import migrations, models


def populate_tracking_tokens(apps, schema_editor):
    Enquiry = apps.get_model("enquiries", "Enquiry")
    for enquiry in Enquiry.objects.filter(tracking_token__isnull=True).iterator():
        enquiry.tracking_token = uuid.uuid4()
        enquiry.save(update_fields=["tracking_token"])


class Migration(migrations.Migration):
    dependencies = [("enquiries", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="enquiry",
            name="book_requests",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="enquiry",
            name="tracking_token",
            field=models.UUIDField(null=True, editable=False),
        ),
        migrations.RunPython(populate_tracking_tokens, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="enquiry",
            name="tracking_token",
            field=models.UUIDField(default=uuid.uuid4, editable=False, unique=True),
        ),
    ]
