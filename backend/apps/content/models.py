from django.db import models
from apps.catalogue.models import Book

from .sanitize import clean_html


class Page(models.Model):
    class Template(models.TextChoices):
        PAGE = "page", "Standard page"
        CATALOGUE = "catalogue", "Catalogue page"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=200)
    meta_title = models.CharField(max_length=200, blank=True)
    meta_description = models.TextField(blank=True)
    template = models.CharField(max_length=20, choices=Template.choices, default=Template.PAGE)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PUBLISHED)
    sort_order = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sort_order", "title"]

    def __str__(self) -> str:
        return self.title


class Section(models.Model):
    class Kind(models.TextChoices):
        HTML = "html", "Rich HTML block"
        BOOK_GRID = "book_grid", "Book grid"
        NEWS_LIST = "news_list", "News list"
        CAREERS_LIST = "careers_list", "Careers list"
        TENDERS_LIST = "tenders_list", "Tenders list"
        RESOURCES_LIST = "resources_list", "Resources list"
        STATISTICS = "statistics", "Statistics block"
        DIGITAL_PARTNERS = "digital_partners", "Digital partners"

    page = models.ForeignKey(Page, related_name="sections", on_delete=models.CASCADE)
    label = models.CharField(max_length=160)
    kind = models.CharField(max_length=30, choices=Kind.choices, default=Kind.HTML)
    html = models.TextField(blank=True)
    settings = models.JSONField(default=dict, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    # Set only for sections created by seed_content. A blank value marks a
    # section an editor added in the dashboard, which the seed command must
    # never update or delete.
    seed_key = models.CharField(max_length=120, blank=True, default="", editable=False, db_index=True)

    class Meta:
        ordering = ["sort_order", "id"]

    def save(self, *args, **kwargs):
        # Sanitise rich HTML on every save so stored content is safe to render.
        if self.kind == self.Kind.HTML:
            self.html = clean_html(self.html)
        if isinstance(self.settings, dict) and self.settings.get("introHtml"):
            self.settings = {**self.settings, "introHtml": clean_html(self.settings["introHtml"])}
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.page.slug} / {self.label}"


class News(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    category = models.CharField(max_length=80, blank=True)
    summary = models.TextField(blank=True)
    body_html = models.TextField(blank=True)
    image = models.CharField(max_length=300, blank=True)
    published_at = models.DateField()
    featured = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PUBLISHED)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-published_at", "-id"]
        verbose_name_plural = "news"

    def save(self, *args, **kwargs):
        self.body_html = clean_html(self.body_html)
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.title


class Career(models.Model):
    title = models.CharField(max_length=255)
    department = models.CharField(max_length=120, blank=True)
    location = models.CharField(max_length=120, blank=True)
    employment_type = models.CharField(max_length=80, blank=True)
    summary = models.TextField(blank=True)
    body_html = models.TextField(blank=True)
    apply_url = models.URLField(max_length=500, blank=True)
    opening_date = models.DateField(null=True, blank=True)
    closing_date = models.DateField(null=True, blank=True)
    is_open = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-is_open", "sort_order", "-id"]

    @property
    def status(self):
        from django.utils import timezone
        today = timezone.now().date()
        if self.closing_date and today > self.closing_date:
            return "expired"
        if self.closing_date and (self.closing_date - today).days <= 7:
            return "closing_soon"
        if self.opening_date and today < self.opening_date:
            return "upcoming"
        return "open"

    def save(self, *args, **kwargs):
        self.body_html = clean_html(self.body_html)
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.title


class Tender(models.Model):
    title = models.CharField(max_length=255)
    category = models.CharField(max_length=120, blank=True)
    summary = models.TextField(blank=True)
    body_html = models.TextField(blank=True)
    document_url = models.CharField(max_length=500, blank=True)
    published_on = models.DateField(null=True, blank=True)
    opening_date = models.DateField(null=True, blank=True)
    closing_date = models.DateField(null=True, blank=True)
    is_open = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = [models.F("published_on").desc(nulls_last=True), "-id"]

    @property
    def status(self):
        from django.utils import timezone
        today = timezone.now().date()
        if self.closing_date and today > self.closing_date:
            return "expired"
        if self.closing_date and (self.closing_date - today).days <= 7:
            return "closing_soon"
        if self.opening_date and today < self.opening_date:
            return "upcoming"
        return "open"

    def save(self, *args, **kwargs):
        self.body_html = clean_html(self.body_html)
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.title


class Resource(models.Model):
    title = models.CharField(max_length=255)
    category = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    file_url = models.CharField(max_length=500)
    external = models.BooleanField(default=False)
    book = models.ForeignKey(Book, null=True, blank=True, on_delete=models.SET_NULL, related_name="resources")
    is_teaching_material = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "title"]

    def __str__(self) -> str:
        return self.title


class TeamPhoto(models.Model):
    """A photo attached to a named card in the About leadership section.

    The leadership markup is edited as HTML, so the photo is keyed by the
    ``data-member`` value on each card rather than by a foreign key. The row is
    optional: a missing row simply leaves the initials placeholder in place.
    """

    key = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=200, blank=True)
    role = models.CharField(max_length=255, blank=True)
    photo = models.CharField(max_length=300, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["key"]
        verbose_name = "team photo"
        verbose_name_plural = "team photos"

    def __str__(self) -> str:
        return self.name or self.key


class DigitalPartner(models.Model):
    """A digital partner displayed on the Digital page.

    Logo, name, URL and display order are all managed from the dashboard so
    that administrators can add, edit, replace or remove partners without
    touching the source code.
    """

    key = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=200)
    url = models.URLField(max_length=500, blank=True)
    logo = models.CharField(max_length=300, blank=True)
    description = models.CharField(max_length=300, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sort_order", "name"]
        verbose_name = "digital partner"
        verbose_name_plural = "digital partners"

    def __str__(self) -> str:
        return self.name


class BackupRecord(models.Model):
    """Tracks backups created, uploaded or attempted through the dashboard."""

    class BackupType(models.TextChoices):
        FULL = "full", "Full (database + media)"
        DATABASE = "database", "Database only"
        MEDIA = "media", "Media only"
        SELECTIVE = "selective", "Selected components"

    class Status(models.TextChoices):
        SUCCESS = "success", "Successful"
        FAILED = "failed", "Failed"
        IN_PROGRESS = "in_progress", "In progress"

    filename = models.CharField(max_length=255)
    backup_type = models.CharField(max_length=20, choices=BackupType.choices, default=BackupType.FULL)
    size = models.PositiveBigIntegerField(default=0)
    components = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUCCESS)
    error = models.TextField(blank=True)
    storage = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="backups",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    restored_at = models.DateTimeField(null=True, blank=True)
    restored_by = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="restored_backups",
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            # One history row per archive file. Failed attempts have no file and
            # are allowed to share the empty filename.
            models.UniqueConstraint(
                fields=["filename"],
                condition=~models.Q(filename=""),
                name="uniq_backup_archive_filename",
            )
        ]

    def __str__(self):
        return f"{self.filename} ({self.get_backup_type_display()})"


class WebsiteTheme(models.Model):
    """A scheduled website theme or campaign.

    When active (within start/end dates), the theme's CSS class is applied
    to the site. When the campaign ends, the site reverts to the default theme.
    """

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=80, unique=True)
    description = models.TextField(blank=True)
    css_class = models.CharField(max_length=80, blank=True, help_text="CSS class applied to the body when active.")
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-start_date", "name"]
        verbose_name = "website theme"
        verbose_name_plural = "website themes"

    @property
    def status(self):
        from django.utils import timezone
        today = timezone.now().date()
        if not self.is_active:
            return "inactive"
        if self.start_date and today < self.start_date:
            return "scheduled"
        if self.end_date and today > self.end_date:
            return "expired"
        return "active"

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            from django.utils.text import slugify

            base = slugify(self.name)[:70] or "theme"
            slug = base
            counter = 2
            existing = WebsiteTheme.objects.exclude(pk=self.pk)
            while existing.filter(slug=slug).exists():
                suffix = f"-{counter}"
                slug = f"{base[: 80 - len(suffix)]}{suffix}"
                counter += 1
            self.slug = slug
        super().save(*args, **kwargs)


class DropdownOption(models.Model):
    """A configurable choice used by dashboard forms.

    Storing these in the database keeps classification lists consistent and
    lets administrators add a new category without a code change.
    """

    class Group(models.TextChoices):
        NEWS_CATEGORY = "news_category", "News category"
        PUBLICATION_CATEGORY = "publication_category", "Catalogue category"
        COLLECTION = "collection", "Catalogue collection"
        DEPARTMENT = "department", "Department"
        JOB_LOCATION = "job_location", "Job location"
        EMPLOYMENT_TYPE = "employment_type", "Employment type"
        TENDER_CATEGORY = "tender_category", "Tender category"
        RESOURCE_CATEGORY = "resource_category", "Resource category"
        EVENT_CATEGORY = "event_category", "Event category"

    group = models.CharField(max_length=40, choices=Group.choices)
    value = models.CharField(max_length=120)
    label = models.CharField(max_length=160)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["group", "sort_order", "label"]
        constraints = [
            models.UniqueConstraint(fields=["group", "value"], name="unique_dropdown_option"),
        ]
        verbose_name = "dropdown option"
        verbose_name_plural = "dropdown options"

    def save(self, *args, **kwargs):
        if not self.value:
            from django.utils.text import slugify

            self.value = slugify(self.label)[:120]
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.get_group_display()}: {self.label}"


class SiteSetting(models.Model):
    """Single row of editable global settings (pk=1)."""

    site_name = models.CharField(max_length=160, default="Kenya Literature Bureau PLC")
    tagline = models.CharField(max_length=200, blank=True)
    phone = models.CharField(max_length=80, blank=True)
    phone_alt = models.CharField(max_length=120, blank=True)
    address = models.CharField(max_length=255, blank=True)
    contact_email = models.EmailField(blank=True)
    customer_email = models.EmailField(blank=True)
    inquiry_recipient_email = models.EmailField(blank=True)
    facebook = models.URLField(blank=True)
    twitter = models.URLField(blank=True)
    instagram = models.URLField(blank=True)
    linkedin = models.URLField(blank=True)
    ebookstore = models.URLField(blank=True)
    announcement = models.CharField(max_length=300, blank=True)
    footer_blurb = models.TextField(blank=True)
    seo_default_title = models.CharField(max_length=200, blank=True)
    seo_default_description = models.TextField(blank=True)
    og_image = models.CharField(max_length=300, blank=True)
    maintenance_mode = models.BooleanField(default=False)
    maintenance_message = models.TextField(blank=True)
    backup_retention = models.PositiveSmallIntegerField(
        default=10,
        help_text="Number of backups to keep. Set to 0 to keep every backup.",
    )
    navigation = models.JSONField(default=list, blank=True)
    footer_columns = models.JSONField(default=list, blank=True)
    statistics = models.JSONField(default=list, blank=True)
    # Fingerprint of the seed files last recorded for this database. Deploys run
    # `seed_content --refresh`, which only creates missing rows; the fingerprint
    # records the release without triggering any overwrite of dashboard content.
    seed_revision = models.CharField(max_length=64, blank=True, editable=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "site settings"
        verbose_name_plural = "site settings"

    @classmethod
    def load(cls) -> "SiteSetting":
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.site_name
