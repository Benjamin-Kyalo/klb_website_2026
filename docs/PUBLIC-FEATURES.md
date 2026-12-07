# Public feature workflows

The public feature endpoints are available through the Django API and are managed in **Admin → Public features**. New feature data is not seeded, so nothing is presented as a KLB event, publication, review or service until staff add and publish it.

## Available features

- Reading lists are stored in the visitor's browser and are not synced across devices.
- Book previews show only the approved excerpt entered on the book record.
- Bulk quote requests submit the selected published catalogue titles and quantities through the existing enquiry inbox. They do not collect payment.
- Teaching materials appear only when a published resource is linked to a published book and marked as teaching material.
- The digital library lists only records marked published after staff confirm publication rights.
- Enquiry tracking and publishing request status use private UUID links. The lookup returns only the subject, status and last update time.
- Reviews remain pending until staff approve them.
- Event registration requests are accepted only for published events with registration open.
- Availability notifications require both the feature switch and a configured SMTP email backend. A notification is marked sent only after the email backend reports success.
- Manuscript and permissions forms are separate switches and can be enabled independently.

## Enabling operational workflows

Set the required environment variables in the deployment environment, then restart the backend. Defaults are all `False`.

```dotenv
AVAILABILITY_ALERTS_ENABLED=True
PUBLIC_REVIEWS_ENABLED=True
PUBLIC_EVENTS_ENABLED=True
EVENT_REGISTRATION_ENABLED=True
MANUSCRIPT_REQUESTS_ENABLED=True
PERMISSIONS_REQUESTS_ENABLED=True
```

Availability alerts also need a real SMTP backend with `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` and the configured sender address. Confirm that KLB has approved each workflow, its contact handling and its moderation process before turning it on. Event and publication records have no sample data.

## Database rollout

The code includes migrations for the new fields and feature records. Apply migrations to the intended database during the normal deployment process:

```powershell
cd backend
python manage.py migrate
```

Do not run that command against a production or Supabase database until the deployment owner has scheduled the schema change and verified a current backup. The implementation session generated and checked migration files but did not apply them to the configured remote database.
