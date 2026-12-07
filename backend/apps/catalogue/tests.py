"""Public catalogue behaviour: filters, facets and related titles."""
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Book


class CatalogueRelatedTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.target = Book.objects.create(
            title="Target mathematics book",
            subject="Mathematics",
            level="Grade 3",
            category="Course book",
            collection="CBE Grade 3",
            language="English",
        )
        cls.closest = Book.objects.create(
            title="Closest mathematics book",
            subject="Mathematics",
            level="Grade 3",
            category="Course book",
            collection="CBE Grade 3",
        )
        cls.subject_match = Book.objects.create(
            title="Another mathematics book",
            subject="Mathematics",
            level="Grade 5",
            category="Revision",
            collection="CBE Grade 5",
        )
        cls.collection_match = Book.objects.create(
            title="Same collection reader",
            subject="English",
            level="Grade 3",
            category="Reader",
            collection="CBE Grade 3",
        )
        cls.unrelated = Book.objects.create(
            title="Unrelated title",
            subject="Biology",
            level="Form 4",
            category="Revision",
            collection="Secondary Form 4",
        )
        cls.unpublished = Book.objects.create(
            title="Unpublished mathematics book",
            subject="Mathematics",
            level="Grade 3",
            category="Course book",
            collection="CBE Grade 3",
            is_published=False,
        )

    def setUp(self):
        self.client = APIClient()

    def test_related_prioritises_subject_then_level_and_excludes_unrelated(self):
        response = self.client.get(f"/api/books/{self.target.slug}/related/")
        self.assertEqual(response.status_code, 200)
        slugs = [row["slug"] for row in response.data]

        self.assertEqual(slugs[0], self.closest.slug)
        self.assertIn(self.subject_match.slug, slugs)
        self.assertIn(self.collection_match.slug, slugs)
        self.assertNotIn(self.unrelated.slug, slugs)
        self.assertNotIn(self.unpublished.slug, slugs)
        self.assertNotIn(self.target.slug, slugs)

    def test_related_limit_is_respected_and_bounded(self):
        response = self.client.get(f"/api/books/{self.target.slug}/related/?limit=2")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 2)

        response = self.client.get(f"/api/books/{self.target.slug}/related/?limit=not-a-number")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 3)

    def test_related_returns_empty_when_nothing_matches(self):
        lonely = Book.objects.create(title="Lonely title", is_published=True)
        response = self.client.get(f"/api/books/{lonely.slug}/related/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])


class CatalogueFilterTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        Book.objects.create(
            title="English course book",
            category="Course book",
            language="English",
            collection="CBE Grade 1",
            level="Grade 1",
            subject="English",
        )
        Book.objects.create(
            title="Kiswahili reader",
            category="Reader",
            language="Kiswahili",
            collection="Readers",
            level="Grade 1",
            subject="Kiswahili",
        )

    def setUp(self):
        self.client = APIClient()

    def test_facets_include_category_and_language(self):
        response = self.client.get("/api/catalogue/filters/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["categories"], ["Course book", "Reader"])
        self.assertEqual(response.data["languages"], ["English", "Kiswahili"])

    def test_category_and_language_filter_narrow_results(self):
        response = self.client.get("/api/books/?category=Reader&language=Kiswahili")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["title"], "Kiswahili reader")
