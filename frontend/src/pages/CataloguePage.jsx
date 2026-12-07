import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getBooks, getCatalogueFilters } from "../lib/api.js";
import { COLLECTION_LABELS, pluralise } from "../lib/format.js";
import Seo, { SITE_URL } from "../lib/seo.js";
import { useSite } from "../context/SiteContext.jsx";
import BookCard from "../components/BookCard.jsx";
import Loading from "../components/Loading.jsx";
import { CloseIcon, SearchIcon } from "../components/Icons.jsx";

const SORT_OPTIONS = [
  { value: "", label: "Catalogue order" },
  { value: "title", label: "Title A to Z" },
  { value: "price", label: "Price: low to high" },
  { value: "-price", label: "Price: high to low" },
  { value: "-new_arrival", label: "New arrivals first" },
];

export default function CataloguePage() {
  const { settings } = useSite();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState(null);
  const [books, setBooks] = useState([]);
  const [count, setCount] = useState(0);
  const [nextUrl, setNextUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [moreError, setMoreError] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchText, setSearchText] = useState(searchParams.get("q") || "");

  const query = useMemo(
    () => ({
      q: searchParams.get("q") || "",
      collection: searchParams.get("collection") || "",
      level: searchParams.get("level") || "",
      subject: searchParams.get("subject") || "",
      category: searchParams.get("category") || "",
      language: searchParams.get("language") || "",
      sort: searchParams.get("sort") || "",
    }),
    [searchParams]
  );

  useEffect(() => {
    setSearchText(query.q);
  }, [query.q]);

  useEffect(() => {
    getCatalogueFilters()
      .then(setFilters)
      .catch(() => setFilters({ collections: [], levels: [], subjects: [], categories: [], languages: [] }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setMoreError(null);
    setBooks([]);
    setCount(0);
    setNextUrl(null);

    const params = { page_size: 24 };
    if (query.q) params.q = query.q;
    if (query.collection) params.collection = query.collection;
    if (query.level) params.level = query.level;
    if (query.subject) params.subject = query.subject;
    if (query.category) params.category = query.category;
    if (query.language) params.language = query.language;
    if (query.sort) params.ordering = query.sort;

    getBooks(params)
      .then((data) => {
        if (cancelled) return;
        setBooks(data.results || []);
        setCount(data.count || 0);
        setNextUrl(data.next);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query]);

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  }

  function clearAll() {
    setSearchParams({});
    setFiltersOpen(false);
  }

  function submitSearch(event) {
    event.preventDefault();
    updateParam("q", searchText.trim());
  }

  async function loadMore() {
    if (!nextUrl || loadingMore) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const url = new URL(nextUrl);
      const params = Object.fromEntries(url.searchParams.entries());
      const pageData = await getBooks(params);
      setBooks((current) => [...current, ...(pageData.results || [])]);
      setNextUrl(pageData.next);
    } catch (err) {
      // Keep the titles already on screen; only the extra page failed.
      setMoreError(err);
    } finally {
      setLoadingMore(false);
    }
  }

  const activeFilters = [
    query.collection && ["collection", `Collection: ${COLLECTION_LABELS[query.collection] || query.collection}`],
    query.level && ["level", `Level: ${query.level}`],
    query.subject && ["subject", `Subject: ${query.subject}`],
    query.category && ["category", `Category: ${query.category}`],
    query.language && ["language", `Language: ${query.language}`],
    query.q && ["q", `“${query.q}”`],
  ].filter(Boolean);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "KLB catalogue",
    numberOfItems: count,
    itemListElement: books.slice(0, 20).map((book, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${SITE_URL}/books/${book.slug}/`,
      name: book.title,
    })),
  };

  return (
    <>
      <Seo
        title="Books & catalogue | Kenya Literature Bureau PLC"
        description="Search the KLB catalogue of CBE, secondary, revision and readers titles. Filter by collection, level, subject, category or language, and view prices and buying options."
        path="/books/"
        jsonLd={jsonLd}
      />

      {/* CBE Curriculum Navigator */}
      <nav className="cbe-navigator" aria-label="CBE curriculum navigator">
        <div className="cbe-navigator__header">
          <h2 className="cbe-navigator__title">CBE curriculum</h2>
          <p className="cbe-navigator__subtitle">Select your grade and learning area</p>
        </div>
        <div className="cbe-navigator__grid">
          <div className="cbe-navigator__filter">
            <label htmlFor="cbe-grade" className="cbe-navigator__label">Grade</label>
            <select
              id="cbe-grade"
              onChange={(e) => updateParam("collection", e.target.value === "all" ? "" : `CBE+${e.target.value}`)}
              aria-label="Select CBE grade"
            >
              <option value="">All grades</option>
              {CBE_GRADES.map((grade) => (
                <option key={grade.value} value={grade.value}>
                  {grade.label}
                </option>
              ))}
            </select>
          </div>
          <div className="cbe-navigator__filter">
            <label htmlFor="cbe-subject" className="cbe-navigator__label">Subject</label>
            <select
              id="cbe-subject"
              onChange={(e) => updateParam("subject", e.target.value)}
              aria-label="Select subject"
            >
              <option value="">All subjects</option>
              <option value="mathematics">Mathematics</option>
              <option value="english">English</option>
              <option value="science">Science</option>
              <option value="kiswahili">Kiswahili</option>
            </select>
          </div>
        </div>
      </nav>

      <section className="catalogue-hero">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Catalogue</span>
          </nav>
          <div className="catalogue-hero__row">
            <div>
              <p className="kicker">The KLB catalogue</p>
              <h1>Find your next book.</h1>
              <p>
                Browse KLB curriculum course books, revision guides, readers and reference titles. Search by title, subject or level.
              </p>
            </div>
            <form className="catalogue-search" onSubmit={submitSearch} role="search">
              <SearchIcon />
              <label className="sr-only" htmlFor="catalogueSearch">
                Search the catalogue
              </label>
              <input
                id="catalogueSearch"
                name="q"
                type="search"
                placeholder="Search titles, subjects or levels"
                autoComplete="off"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
              />
              <button type="submit">Search</button>
            </form>
          </div>
          <div className="active-filters catalogue-chips">
            {(filters?.collections || []).map((collection) => (
              <a
                className={`filter-chip${query.collection === collection ? " is-active" : ""}`}
                href={`/books/?collection=${encodeURIComponent(collection)}`}
                key={collection}
                onClick={(event) => {
                  event.preventDefault();
                  updateParam("collection", query.collection === collection ? "" : collection);
                }}
              >
                {COLLECTION_LABELS[collection] || collection}
              </a>
            ))}
          </div>
        </div>
      </section>

      <div className="container catalogue-layout">
        <aside className={`filters${filtersOpen ? " is-open" : ""}`} aria-label="Catalogue filters">
          <div className="filters__head">
            <strong>Filter</strong>
            <button className="filters__clear" type="button" onClick={clearAll}>
              Clear all
            </button>
            <button
              className="icon-btn filters-close-mobile"
              type="button"
              onClick={() => setFiltersOpen(false)}
              aria-label="Close filters"
            >
              <CloseIcon />
            </button>
          </div>

          <FilterGroup
            title="Collection"
            field="collection"
            values={filters?.collections}
            selected={query.collection}
            labels={COLLECTION_LABELS}
            onChange={updateParam}
          />
          <FilterGroup
            title="Level"
            field="level"
            values={filters?.levels}
            selected={query.level}
            onChange={updateParam}
          />
          <FilterGroup
            title="Category"
            field="category"
            values={filters?.categories}
            selected={query.category}
            onChange={updateParam}
          />
          <FilterGroup
            title="Subject"
            field="subject"
            values={filters?.subjects}
            selected={query.subject}
            onChange={updateParam}
            collapsed
          />
          <FilterGroup
            title="Language"
            field="language"
            values={filters?.languages}
            selected={query.language}
            onChange={updateParam}
            collapsed
          />
          <div className="btn-row" style={{ marginTop: "1.2rem" }}>
            <button className="btn btn--primary btn--full filters-toggle" type="button" onClick={() => setFiltersOpen(false)}>
              Show results
            </button>
          </div>
        </aside>

        <div>
          <div className="catalogue-toolbar">
            <p className="result-count">
              {loading ? (
                <span>Loading titles…</span>
              ) : (
                <>
                  <strong>{count}</strong> {count === 1 ? "title" : "titles"}{" "}
                  {activeFilters.length ? <span>matching your filters</span> : null}
                </>
              )}
            </p>
            <div className="catalogue-toolbar__actions">
              <button className="btn btn--secondary btn--sm filters-open" type="button" onClick={() => setFiltersOpen(true)}>
                Filters
              </button>
              <label className="sort-select">
                Sort by
                <select
                  value={query.sort}
                  onChange={(event) => updateParam("sort", event.target.value)}
                  aria-label="Sort catalogue"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option value={option.value} key={option.value || "default"}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {activeFilters.length ? (
            <div className="active-filters">
              {activeFilters.map(([key, label]) => (
                <button className="filter-chip" type="button" key={key} onClick={() => updateParam(key, "")}>
                  {label} <span aria-hidden="true">×</span>
                </button>
              ))}
              <button className="filter-chip filter-chip--clear" type="button" onClick={clearAll}>
                Clear all
              </button>
            </div>
          ) : null}

          <h2 className="sr-only">Catalogue results</h2>

          {loading ? (
            <Loading label="Loading the catalogue…" />
          ) : error ? (
            <div className="catalogue-empty">
              <strong>The catalogue could not be loaded.</strong>
              <p>{error.message}</p>
              <button className="btn btn--secondary" type="button" onClick={() => window.location.reload()}>
                Try again
              </button>
            </div>
          ) : books.length ? (
            <>
              <div className="book-grid catalogue-grid">
                {books.map((book, index) => (
                  <BookCard book={book} eager={index < 8} hideFeatured key={book.id} />
                ))}
              </div>
              {moreError ? (
                <p className="catalogue-end muted-meta" role="alert">
                  More titles could not be loaded. The {pluralise(books.length, "title")} above are still available.{" "}
                  <button className="link-button" type="button" onClick={loadMore}>
                    Try again
                  </button>
                </p>
              ) : null}
              {nextUrl && !moreError ? (
                <div className="load-more">
                  <button className="btn btn--secondary" type="button" onClick={loadMore} disabled={loadingMore}>
                    {loadingMore ? "Loading…" : "Show more titles"}
                  </button>
                </div>
              ) : nextUrl ? null : (
                <p className="catalogue-end muted-meta">
                  Showing all {pluralise(count, "title")} for this search.
                </p>
              )}
            </>
          ) : (
            <div className="catalogue-empty">
              <strong>No titles match those filters.</strong>
              <p>Try removing a filter or searching for a broader term such as “mathematics” or “Grade 3”.</p>
              <button className="btn btn--secondary" type="button" onClick={clearAll}>
                Clear all filters
              </button>
            </div>
          )}

          <div className="callout" style={{ marginTop: "2.5rem" }}>
            <strong>About this catalogue</strong>
            <p>
              Titles, covers and prices are drawn from KLB&apos;s public ebookstore. Prices shown are e-book prices
              where listed and may differ from print prices. ISBNs and publication dates are not published on the
              ebookstore, so they appear only when KLB has supplied them. Confirm edition, availability and price with{" "}
              <a href={`mailto:${settings.customer_email}`}>{settings.customer_email}</a> before ordering.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

const ALL_LABELS = {
  Collection: "All collections",
  Level: "All levels",
  Category: "All categories",
  Subject: "All subjects",
  Language: "All languages",
  Grade: "All grades",
};

// CBE grade levels mapping to collections
const CBE_GRADES = [
  { value: "grade-1", label: "Grade 1" },
  { value: "grade-2", label: "Grade 2" },
  { value: "grade-3", label: "Grade 3" },
  { value: "grade-4", label: "Grade 4" },
  { value: "grade-5", label: "Grade 5" },
  { value: "grade-6", label: "Grade 6" },
  { value: "grade-7", label: "Grade 7" },
  { value: "grade-8", label: "Grade 8" },
];

function FilterGroup({ title, field, values, selected, labels = {}, onChange, collapsed = false }) {
  if (!values || !values.length) return null;
  const groupName = `catalogue-filter-${field}`;
  return (
    <details className="filter-group" open={!collapsed}>
      <summary>{title}</summary>
      <div className="filter-options">
        <label className="check">
          <input type="radio" name={groupName} checked={!selected} onChange={() => onChange(field, "")} />
          <span>{ALL_LABELS[title] || `All ${title.toLowerCase()}`}</span>
        </label>
        {values.map((value) => (
          <label className="check" key={value}>
            <input
              type="radio"
              name={groupName}
              checked={selected === value}
              onChange={() => onChange(field, value)}
            />
            <span>{labels[value] || value}</span>
          </label>
        ))}
      </div>
    </details>
  );
}
