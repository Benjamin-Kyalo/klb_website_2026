"""Replace unverified catalogue and e-book counts in seed-origin content.

The supplied snapshot claimed "1,000+" titles, "250+" e-books and fixed
collection totals. Those numbers cannot be verified from the published
catalogue. This migration corrects only the exact seed wording; any content an
editor has already changed is left alone. It runs after the content app's
latest schema migration and is a no-op on a fresh database (the corrected seed
file is inserted later by ``seed_content``).
"""
import re

from django.db import migrations

TEXT_REPLACEMENTS = [
    (
        "Kenya Literature Bureau PLC publishes and prints CBE, secondary, revision and readers titles. "
        "Search over 1,000 KLB books, buy e-books, and enquire about bulk orders or printing services.",
        "Explore Kenya Literature Bureau PLC publications, including curriculum course books, secondary "
        "titles, revision guides, readers and reference books. Find catalogue titles, digital access "
        "information and publishing and printing services.",
    ),
    (
        '<div><strong data-count="1000" data-suffix="+" data-final="1,000+">0</strong>'
        "<span>titles published</span></div>",
        "<div><strong>Curriculum</strong><span>primary to tertiary</span></div>",
    ),
    (
        '<div><strong data-count="250" data-suffix="+" data-final="250+">0</strong>'
        "<span>e-books online</span></div>",
        "<div><strong>Print &amp; digital</strong><span>under one roof</span></div>",
    ),
    ("All 128 catalogue titles", "Browse the full catalogue"),
    (
        "1,000+ titles and 250+ e-books through KLB and its partners.",
        "A national catalogue in print and digital, through KLB and its partners.",
    ),
    (
        "More than 250 KLB titles are available as e-books through the KLB ebookstore and our digital "
        "partners, for laptops, tablets and phones.",
        "KLB titles are available as e-books through the KLB ebookstore and our digital partners, for "
        "laptops, tablets and phones.",
    ),
    ("<strong>250+ titles online</strong>", "<strong>KLB e-books</strong>"),
    (
        "Find out how to buy KLB e-books from the KLB ebookstore, Opiq, Amazon, Snapplify, Ekitabu and "
        "WorldReader. More than 250 digital titles.",
        "Find out how to buy KLB e-books from the KLB ebookstore, Opiq, Amazon, Snapplify, Ekitabu and "
        "WorldReader.",
    ),
    (
        "More than 250 KLB titles are available as e-books through the KLB ebookstore and our digital "
        "partners, readable on phones, tablets and laptops.",
        "KLB titles are available as e-books through the KLB ebookstore and our digital partners, "
        "readable on phones, tablets and laptops.",
    ),
    (
        "<strong>250+</strong><br>e-book titles<br>",
        "<strong>E-books</strong><br>via KLB and partners<br>",
    ),
    (
        "More than 1,000 titles and 250 e-books, with operations in Kenya and the wider East African "
        "region.",
        "A national catalogue in print and digital, with operations in Kenya and the wider East African "
        "region.",
    ),
    ("Search 128 KLB titles:", "Search KLB titles:"),
]

SEED_COLLECTION_COUNTS = {"19 titles", "45 titles", "14 titles", "49 titles", "1 titles"}
COLLECTION_COUNT_RE = re.compile(r'<span class="collection-tile__count">([^<]*)</span>')


def _remove_seed_collection_counts(html):
    """Strip the supplied static collection totals from the seed section.

    Only the known seed wording is removed, and only from the "Browse by
    collection" section, so editor-created counts and other pages are left
    untouched.
    """
    if '<p class="kicker">Browse by collection</p>' not in html:
        return html

    def replace(match):
        return "" if match.group(1) in SEED_COLLECTION_COUNTS else match.group(0)

    return COLLECTION_COUNT_RE.sub(replace, html)

OLD_NAVIGATION_INTRO = (
    "More than 1,000 titles for every stage of learning — from Grade 1 to tertiary, plus readers and "
    "literature."
)
NEW_NAVIGATION_INTRO = (
    "Titles for every stage of learning — from Grade 1 to tertiary, plus readers and literature."
)

OLD_STATISTICS = [
    {"value": "1947", "label": "Established as the East African Literature Bureau", "animate": True},
    {"value": "1000", "suffix": "+", "label": "Titles published across every level", "animate": True},
    {"value": "250", "suffix": "+", "label": "E-books available worldwide", "animate": True},
    {"value": "300", "suffix": "+", "label": "Employees countrywide", "animate": True},
]
NEW_STATISTICS = [
    {"value": "1947", "label": "Established as the East African Literature Bureau", "animate": False},
    {"value": "Print", "label": "Curriculum and general publishing"},
    {"value": "Digital", "label": "E-books through KLB and partners"},
    {"value": "Nairobi", "label": "Head office and printing press"},
]


def _replace_text(value):
    for old, new in TEXT_REPLACEMENTS:
        value = value.replace(old, new)
    return value


def _replace_navigation(navigation):
    changed = False
    for item in navigation or []:
        panel = item.get("panel") if isinstance(item, dict) else None
        if not isinstance(panel, dict):
            continue
        if panel.get("intro") == OLD_NAVIGATION_INTRO:
            panel["intro"] = NEW_NAVIGATION_INTRO
            changed = True
    return changed


def fix_unverified_counts(apps, schema_editor):
    Page = apps.get_model("content", "Page")
    Section = apps.get_model("content", "Section")
    SiteSetting = apps.get_model("content", "SiteSetting")

    for page in Page.objects.filter(slug__in=["home", "digital", "books"]):
        description = page.meta_description or ""
        updated = _replace_text(description)
        if updated != description:
            page.meta_description = updated
            page.save(update_fields=["meta_description"])

    for section in Section.objects.all():
        html = section.html or ""
        settings = section.settings or {}
        changed_fields = []

        updated_html = _replace_text(html)
        updated_html = _remove_seed_collection_counts(updated_html)
        if updated_html != html:
            section.html = updated_html
            changed_fields.append("html")

        changed_settings = False
        for key, value in list(settings.items()):
            if isinstance(value, str):
                updated = _replace_text(value)
                if updated != value:
                    settings[key] = updated
                    changed_settings = True
        if changed_settings:
            section.settings = settings
            changed_fields.append("settings")

        if changed_fields:
            section.save(update_fields=changed_fields)

    for site_setting in SiteSetting.objects.all():
        changed_fields = []
        if site_setting.statistics == OLD_STATISTICS:
            site_setting.statistics = NEW_STATISTICS
            changed_fields.append("statistics")
        if _replace_navigation(site_setting.navigation):
            changed_fields.append("navigation")
        if changed_fields:
            site_setting.save(update_fields=changed_fields)


class Migration(migrations.Migration):
    dependencies = [
        ("content", "0018_fix_news_kicker_escaping"),
    ]

    operations = [
        migrations.RunPython(fix_unverified_counts, migrations.RunPython.noop),
    ]
