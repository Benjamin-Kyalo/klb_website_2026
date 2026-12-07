"""Site-level helpers: sitemap, robots, health check and the SPA shell."""
import mimetypes
from datetime import date
from pathlib import Path
from xml.sax.saxutils import escape

from django.conf import settings
from django.db import DatabaseError
from django.http import FileResponse, Http404, HttpResponse, JsonResponse
from django.utils import timezone

PUBLIC_PATHS = ["/", "/books/", "/news/", "/about/", "/services/", "/digital/", "/resources/", "/careers/", "/tenders/", "/contact/", "/privacy/", "/terms/"]


def sitemap_xml(request):
    """Database-driven sitemap for pages, books and news."""
    from apps.catalogue.models import Book
    from apps.content.models import News, Page

    base = request.build_absolute_uri("/").rstrip("/")
    urls = []

    pages = Page.objects.filter(status=Page.Status.PUBLISHED)
    for page in pages:
        urls.append((f"{base}/{'' if page.slug == 'home' else page.slug + '/'}", page.updated_at.date()))

    for book in Book.objects.filter(is_published=True).only("slug", "updated_at"):
        urls.append((f"{base}/books/{book.slug}/", book.updated_at.date()))

    for article in News.objects.filter(status=News.Status.PUBLISHED).only("slug", "updated_at"):
        urls.append((f"{base}/news/{article.slug}/", article.updated_at.date()))

    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, lastmod in urls:
        lines.append("  <url>")
        lines.append(f"    <loc>{escape(loc)}</loc>")
        lines.append(f"    <lastmod>{lastmod.isoformat()}</lastmod>")
        lines.append("  </url>")
    lines.append("</urlset>")
    return HttpResponse("\n".join(lines), content_type="application/xml")


def robots_txt(request):
    base = request.build_absolute_uri("/").rstrip("/")
    lines = [
        "User-agent: *",
        "Allow: /",
        "Disallow: /admin/",
        "Disallow: /api/",
        f"Sitemap: {base}/sitemap.xml",
        "",
    ]
    return HttpResponse("\n".join(lines), content_type="text/plain")


def health(request):
    from django.db import connection

    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return JsonResponse({"status": "ok", "time": timezone.now().isoformat(), "date": date.today().isoformat()})
    except Exception as exc:  # pragma: no cover - defensive
        return JsonResponse({"status": "error", "detail": str(exc)}, status=503)


def _spa_path_exists(path):
    """Return True when the SPA has a public route for this URL path.

    The client-side router renders a not-found page for unknown paths, but the
    HTTP response must also carry a 404 status so search engines do not treat
    soft-404 pages as real content. Only published CMS pages, books and news
    articles are considered valid; the dashboard and catalogue index are
    always valid client routes.
    """
    from apps.catalogue.models import Book
    from apps.content.models import News, Page

    segments = [segment for segment in path.strip("/").split("/") if segment]
    if not segments:
        return True

    first = segments[0]
    if first == "admin":
        return True
    try:
        if first == "books":
            if len(segments) == 1:
                return True
            if len(segments) == 2:
                return Book.objects.filter(is_published=True, slug=segments[1]).exists()
            return False
        if first == "news" and len(segments) == 2:
            return News.objects.filter(status=News.Status.PUBLISHED, slug=segments[1]).exists()
        if len(segments) == 1:
            return Page.objects.filter(status=Page.Status.PUBLISHED, slug=segments[0]).exists()
    except DatabaseError:
        # A database outage already degrades the API. Serving the shell keeps
        # static pages and the branded error state reachable instead of a 500.
        return True
    return False


def serve_spa(request, path=""):
    """Serve the built React app, or a helpful message when it is not built.

    Unknown public routes still receive the SPA shell so the client can render
    the branded not-found page, but the response status is 404. Missing assets
    and unknown API/media paths never fall back to HTML.
    """
    dist = Path(settings.FRONTEND_DIST)
    normalized = path.strip("/")
    first_segment = normalized.split("/", 1)[0]

    if first_segment in {"api", "media"}:
        raise Http404("Not found")

    # Serve real files from the build output (hashed JS/CSS and public assets).
    if normalized:
        candidate = (dist / normalized).resolve()
        try:
            candidate.relative_to(dist.resolve())
        except ValueError:
            raise Http404("Not found")
        if candidate.is_file():
            content_type, _ = mimetypes.guess_type(str(candidate))
            return FileResponse(open(candidate, "rb"), content_type=content_type or "application/octet-stream")

        # A missing file with an extension is an asset request, not an app route.
        if Path(normalized).suffix:
            raise Http404("Not found")

    index = dist / "index.html"
    if index.exists():
        status = 200 if _spa_path_exists(normalized) else 404
        return FileResponse(open(index, "rb"), content_type="text/html", status=status)

    return HttpResponse(
        "<!doctype html><html><head><title>KLB website</title></head><body "
        "style='font-family:system-ui;padding:3rem;max-width:42rem;margin:auto;line-height:1.6'>"
        "<h1>KLB website API is running</h1>"
        "<p>The React front end has not been built yet. Run "
        "<code>cd frontend &amp;&amp; npm install &amp;&amp; npm run build</code>, then reload this page.</p>"
        "<p>API health: <a href='/health/'>/health/</a></p>"
        "</body></html>",
        content_type="text/html",
        status=200,
    )
