"""HTTP status behaviour for the single-page app shell."""
import tempfile
from datetime import date
from pathlib import Path

from django.test import TestCase, override_settings

from apps.catalogue.models import Book
from apps.content.models import News, Page


class SpaFallbackTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        Page.objects.create(slug="about", title="About")
        Page.objects.create(slug="news", title="News")
        Page.objects.create(slug="draft-page", title="Draft page", status=Page.Status.DRAFT)
        Book.objects.create(slug="published-book", title="Published book")
        Book.objects.create(slug="draft-book", title="Draft book", is_published=False)
        News.objects.create(
            title="Published news",
            slug="published-news",
            published_at=date(2026, 1, 1),
        )
        News.objects.create(
            title="Draft news",
            slug="draft-news",
            published_at=date(2026, 1, 1),
            status=News.Status.DRAFT,
        )

    def setUp(self):
        self._dist = tempfile.TemporaryDirectory()
        self.addCleanup(self._dist.cleanup)
        Path(self._dist.name, "index.html").write_text(
            "<!doctype html><html><body><div id=\"root\">KLB</div></body></html>",
            encoding="utf-8",
        )
        override = override_settings(FRONTEND_DIST=Path(self._dist.name))
        override.enable()
        self.addCleanup(override.disable)

    @staticmethod
    def read_body(response):
        """Consume and release a streaming response, then return its bytes."""
        try:
            return b"".join(response.streaming_content)
        finally:
            response.close()

    def test_known_public_routes_return_200(self):
        for path in [
            "/",
            "/about/",
            "/books/",
            "/books/published-book/",
            "/news/",
            "/news/published-news/",
            "/admin/",
        ]:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200, path)
            self.assertIn(b'id="root"', self.read_body(response), path)

    def test_unknown_routes_return_404_with_the_spa_shell(self):
        for path in ["/not-a-real-page/", "/books/not-a-book/", "/news/not-news/"]:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 404, path)
            self.assertIn(b'id="root"', self.read_body(response), path)

    def test_draft_and_unpublished_content_returns_404(self):
        for path in ["/draft-page/", "/books/draft-book/", "/news/draft-news/"]:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 404, path)
            response.close()

    def test_missing_assets_and_api_paths_do_not_fall_back_to_html(self):
        for path in ["/assets/missing.js", "/api/not-a-real-endpoint/"]:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 404, path)
            self.assertNotIn(b'id="root"', response.content, path)

    def test_database_outage_serves_the_shell_instead_of_a_500(self):
        from django.db import DatabaseError
        from unittest import mock

        with mock.patch.object(Book.objects, "filter", side_effect=DatabaseError("down")):
            response = self.client.get("/books/any-book/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'id="root"', self.read_body(response))
