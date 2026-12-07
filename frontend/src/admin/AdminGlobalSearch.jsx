import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { admin } from "../lib/api.js";
import { SearchIcon } from "../components/Icons.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import AdminIcon from "./AdminIcons.jsx";

const INDEX = [
  { resource: "pages", module: "pages", group: "Website content", label: "Pages", route: "/admin/pages", icon: "pages", title: (row) => row.title, detail: (row) => row.slug },
  { resource: "books", module: "books", group: "Website content", label: "Books", route: "/admin/books", icon: "book", title: (row) => row.title, detail: (row) => [row.subject, row.isbn].filter(Boolean).join(" · ") },
  { resource: "news", module: "news", group: "Website content", label: "News", route: "/admin/news", icon: "news", title: (row) => row.title, detail: (row) => [row.category, row.summary].filter(Boolean).join(", ") },
  { resource: "careers", module: "careers", group: "Website content", label: "Careers", route: "/admin/careers", icon: "briefcase", title: (row) => row.title, detail: (row) => [row.department, row.location].filter(Boolean).join(" · ") },
  { resource: "tenders", module: "tenders", group: "Website content", label: "Tenders", route: "/admin/tenders", icon: "tenders", title: (row) => row.title, detail: (row) => row.category },
  { resource: "resources", module: "resources", group: "Website content", label: "Resources", route: "/admin/resources", icon: "resource", title: (row) => row.title, detail: (row) => row.category },
  { resource: "digital-publications", module: "engagement", group: "Public features", label: "Digital publications", route: "/admin/public-features?section=publications", icon: "archive", title: (row) => row.title, detail: (row) => row.category },
  { resource: "events", module: "engagement", group: "Public features", label: "Events", route: "/admin/public-features?section=events", icon: "activity", title: (row) => row.title, detail: (row) => row.location },
  { resource: "event-registrations", module: "engagement", group: "Public features", label: "Event registrations", route: "/admin/public-features?section=registrations", icon: "inbox", title: (row) => row.name, detail: (row) => row.event_title },
  { resource: "book-reviews", module: "engagement", group: "Public features", label: "Book reviews", route: "/admin/public-features?section=reviews", icon: "book", title: (row) => row.title || row.name, detail: (row) => row.book_title },
  { resource: "availability-alerts", module: "engagement", group: "Public features", label: "Availability alerts", route: "/admin/public-features?section=alerts", icon: "mail", title: (row) => row.email, detail: (row) => row.book_title },
  { resource: "public-requests", module: "engagement", group: "Public features", label: "Publishing requests", route: "/admin/public-features?section=requests", icon: "inbox", title: (row) => row.subject, detail: (row) => row.request_type },
  { resource: "digital-partners", module: "pages", group: "Website content", label: "Digital partners", route: "/admin/digital-partners", icon: "globe", title: (row) => row.name, detail: (row) => row.description },
  { resource: "enquiries", module: "enquiries", group: "Communications", label: "Enquiries", route: "/admin/enquiries", icon: "inbox", title: (row) => row.subject || row.name, detail: (row) => [row.name, row.email].filter(Boolean).join(" · ") },
  { resource: "subscribers", module: "subscribers", group: "Communications", label: "Subscribers", route: "/admin/subscribers", icon: "mail", title: (row) => row.email, detail: () => "Newsletter subscriber" },
  { resource: "themes", module: "pages", group: "Administration", label: "Website themes", route: "/admin/themes", icon: "palette", title: (row) => row.name, detail: (row) => row.description },
  { resource: "options", module: "options", group: "Administration", label: "Dropdown options", route: "/admin/options", icon: "list", title: (row) => row.label, detail: (row) => [row.group, row.value].filter(Boolean).join(", ") },
  { resource: "users", module: "users", group: "Administration", label: "Users", route: "/admin/users", icon: "users", title: (row) => row.full_name || row.username || row.email, detail: (row) => [row.email, row.username].filter(Boolean).join(", ") },
  { resource: "activity", module: "activity", group: "Administration", label: "Activity log", route: "/admin/activity", icon: "activity", title: (row) => row.object_label || row.action_label || row.action, detail: (row) => [row.actor_name, row.module].filter(Boolean).join(" · ") },
];

const SEARCH_FIELDS = {
  pages: ["title", "slug"],
  books: ["title", "isbn", "subject"],
  news: ["title", "category", "summary"],
  careers: ["title", "location", "department"],
  tenders: ["title", "category"],
  resources: ["title", "category"],
  "digital-publications": ["title", "description", "category"],
  events: ["title", "summary", "location"],
  "event-registrations": ["name", "email", "organisation", "event_title"],
  "book-reviews": ["name", "title", "body", "book_title"],
  "availability-alerts": ["email", "book_title"],
  "public-requests": ["name", "email", "subject", "request_type"],
  "digital-partners": ["name", "description"],
  enquiries: ["name", "email", "subject"],
  subscribers: ["email"],
  themes: ["name", "description"],
  options: ["label", "value", "group"],
  users: ["full_name", "username", "email"],
  activity: ["object_label", "action_label", "action", "actor_name", "module"],
};

function normalizeSearchText(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function matchesSearch(row, item, query) {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  const fields = (SEARCH_FIELDS[item.resource] || [])
    .map((field) => normalizeSearchText(row[field]))
    .filter(Boolean);
  return terms.every((term) => fields.some((field) => field.includes(term)));
}

function rowsFrom(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function AdminGlobalSearch() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const id = useId();
  const wrapperRef = useRef(null);
  const requestRef = useRef(0);
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const [groups, setGroups] = useState([]);
  const [shortcuts, setShortcuts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        wrapperRef.current?.querySelector("input")?.focus();
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    }
    function onPointerDown(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  async function runSearch(event) {
    event.preventDefault();
    const term = query.trim();
    setOpen(true);
    setError("");
    if (term.length < 2) {
      setError("Enter at least two characters to search.");
      setGroups([]);
      setShortcuts([]);
      return;
    }

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setBusy(true);
    setSearched(term);
    const available = INDEX.filter((item) => can(item.module, "view"));
    const normalizedTerms = normalizeSearchText(term).split(/\s+/).filter(Boolean);
    setShortcuts(available.filter((item) => {
      const sectionName = normalizeSearchText(item.label);
      return normalizedTerms.every((part) => sectionName.includes(part));
    }));
    const results = await Promise.all(
      available.map(async (item) => {
        try {
          const data = await admin.list(item.resource, { search: term, page_size: 24 });
          const rows = rowsFrom(data).filter((row) => (
            item.title(row) && matchesSearch(row, item, term)
          ));
          return { item, rows };
        } catch {
          return { item, rows: [] };
        }
      })
    );
    if (requestId !== requestRef.current) return;
    setGroups(results.filter((group) => group.rows.length));
    setBusy(false);
  }

  function openResult(item) {
    const params = new URLSearchParams({ search: searched });
    setOpen(false);
    navigate(`${item.route}?${params.toString()}`);
  }

  function openSection(item) {
    setOpen(false);
    navigate(item.route);
  }

  const resultCount = groups.reduce((total, group) => total + group.rows.length, 0);

  return (
    <div className="admin-global-search" ref={wrapperRef}>
      <form className="admin-global-search__form" role="search" onSubmit={runSearch}>
        <SearchIcon size={17} />
        <label className="sr-only" htmlFor={`${id}-input`}>Search admin content</label>
        <input
          id={`${id}-input`}
          type="search"
          value={query}
          placeholder="Search pages, books, enquiries…"
          autoComplete="off"
          onFocus={() => setOpen(Boolean(searched || error))}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(false);
          }}
        />
        <kbd aria-hidden="true">Ctrl K</kbd>
        <button type="submit" aria-label="Search all admin records" disabled={busy}>
          <SearchIcon size={16} />
        </button>
      </form>

      {open ? (
        <div className="admin-global-search__results" id={`${id}-results`} role="region" aria-label="Search results" aria-live="polite">
          {busy ? <p className="admin-global-search__message">Searching admin records…</p> : null}
          {!busy && error ? <p className="admin-global-search__message">{error}</p> : null}
          {!busy && !error && searched && resultCount === 0 && shortcuts.length === 0 ? (
            <p className="admin-global-search__message">No records matched “{searched}”.</p>
          ) : null}
          {!busy && shortcuts.length ? (
            <section className="admin-global-search__group" aria-label="Matching admin sections">
              <h2><AdminIcon name="grid" size={15} />Admin sections</h2>
              {shortcuts.map((item) => (
                <button
                  className="admin-global-search__result"
                  type="button"
                  key={`section-${item.resource}`}
                  onClick={() => openSection(item)}
                >
                  <span>{item.label}</span>
                  <small>Open {item.label.toLocaleLowerCase()}</small>
                </button>
              ))}
            </section>
          ) : null}
          {!busy && groups.map(({ item, rows }) => (
            <section className="admin-global-search__group" key={item.resource}>
              <h2><AdminIcon name={item.icon} size={15} />{item.label}</h2>
              {rows.map((row) => (
                <button
                  className="admin-global-search__result"
                  type="button"
                  key={`${item.resource}-${row.id || row.slug || item.title(row)}`}
                  onClick={() => openResult(item)}
                >
                  <span>{item.title(row)}</span>
                  {item.detail(row) ? <small>{item.detail(row)}</small> : null}
                </button>
              ))}
            </section>
          ))}
          {!busy && resultCount > 0 ? (
            <p className="admin-global-search__footer">Select a result to open its list filtered by “{searched}”.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
