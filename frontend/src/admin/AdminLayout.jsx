import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import AdminGlobalSearch from "./AdminGlobalSearch.jsx";
import AdminIcon from "./AdminIcons.jsx";

const TITLES = [
  ["/admin/pages", "Pages"],
  ["/admin/team-photos", "Team photos"],
  ["/admin/digital-partners", "Digital partners"],
  ["/admin/themes", "Website themes"],
  ["/admin/backup", "Backup and restore"],
  ["/admin/books", "Catalogue"],
  ["/admin/news", "News"],
  ["/admin/careers", "Careers"],
  ["/admin/tenders", "Tenders"],
  ["/admin/resources", "Resources"],
  ["/admin/enquiries", "Enquiries"],
  ["/admin/public-features", "Public features"],
  ["/admin/subscribers", "Newsletter"],
  ["/admin/settings", "Site settings"],
  ["/admin/users", "Users and permissions"],
  ["/admin/activity", "Activity log"],
  ["/admin/options", "Dropdown options"],
  ["/admin/account", "Your account"],
];

function UserInitials({ name }) {
  const initials = String(name || "KLB")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return <span className="admin-userchip__initials" aria-hidden="true">{initials || "K"}</span>;
}

export default function AdminLayout({ children }) {
  const { user, logout, can, roleLabel, isSuperAdministrator } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState(
    () => new Set(["Communications", "Administration"]),
  );

  useEffect(() => {
    document.body.classList.add("admin-body");
    return () => document.body.classList.remove("admin-body");
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const title = TITLES.find(([path]) => pathname.startsWith(path))?.[1] || "Dashboard";
  const displayName = user?.display_name || user?.email || "KLB staff member";

  async function handleLogout() {
    await logout();
    navigate("/admin/login", { replace: true });
  }

  const contentNav = [
    { to: "/admin/pages", label: "Pages", module: "pages", icon: "pages" },
    { to: "/admin/books", label: "Book catalogue", module: "books", icon: "book" },
    { to: "/admin/news", label: "News and announcements", module: "news", icon: "news" },
    { to: "/admin/resources", label: "Resources", module: "resources", icon: "resource" },
    { to: "/admin/careers", label: "Careers", module: "careers", icon: "briefcase" },
    { to: "/admin/tenders", label: "Tenders", module: "tenders", icon: "tenders" },
    { to: "/admin/team-photos", label: "Team photos", module: "pages", icon: "image" },
    { to: "/admin/digital-partners", label: "Digital partners", module: "pages", icon: "globe" },
  ].filter((item) => can(item.module, "view"));

  const audienceNav = [
    { to: "/admin/enquiries", label: "Contact enquiries", module: "enquiries", icon: "inbox" },
    { to: "/admin/subscribers", label: "Newsletter subscribers", module: "subscribers", icon: "mail" },
    { to: "/admin/public-features", label: "Public features", module: "engagement", icon: "globe" },
  ].filter((item) => can(item.module, "view"));

  const systemNav = [
    { to: "/admin/settings", label: "Site settings", module: "settings", icon: "settings" },
    { to: "/admin/themes", label: "Website themes", module: "pages", icon: "palette" },
    { to: "/admin/backup", label: "Backup and restore", module: "backup", icon: "archive" },
    { to: "/admin/users", label: "Users and permissions", module: "users", icon: "users" },
    { to: "/admin/activity", label: "Activity log", module: "activity", icon: "activity" },
    { to: "/admin/options", label: "Dropdown options", module: "options", manage: true, icon: "list" },
  ].filter((item) => (
    item.manage
      ? can(item.module, "create") || can(item.module, "edit")
      : can(item.module, "view")
  ));

  const sections = [
    { label: "Website content", icon: "pages", items: contentNav },
    { label: "Communications", icon: "inbox", items: audienceNav },
    { label: "Administration", icon: "settings", items: systemNav },
  ].filter((section) => section.items.length);

  useEffect(() => {
    const activeSection = sections.find((section) =>
      section.items.some((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
    );
    if (!activeSection) return;
    setCollapsedSections((current) => {
      if (!current.has(activeSection.label)) return current;
      const next = new Set(current);
      next.delete(activeSection.label);
      return next;
    });
  }, [pathname]);

  function toggleSection(label) {
    setCollapsedSections((current) => {
      const next = new Set(current);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  return (
    <>
      <a className="admin-skip" href="#admin-main">Skip to main content</a>
      <div className={`admin-shell${menuOpen ? " admin-shell--menu" : ""}`}>
        <aside
          className={`admin-sidebar${menuOpen ? " is-open" : ""}`}
          id="admin-sidebar"
          aria-label="Administration navigation"
        >
          <Link className="admin-brand" to="/admin" aria-label="KLB Administration dashboard">
            <span className="admin-brand__mark">
              <img src="/assets/klb-emblem.png" alt="" width="482" height="482" />
            </span>
            <span className="admin-brand__copy">
              <strong>KLB Administration</strong>
              <small>Kenya Literature Bureau PLC</small>
            </span>
          </Link>

          <div className="admin-sidebar__search">
            <AdminGlobalSearch />
          </div>

          <nav className="admin-nav" aria-label="Primary administration">
            <div className="admin-nav__group admin-nav__group--overview">
              <p className="admin-nav__label">Workspace</p>
              <NavLink to="/admin" end className={({ isActive }) => (isActive ? "is-active" : undefined)}>
                <AdminIcon name="grid" className="admin-nav__item-icon" />
                <span>Dashboard</span>
              </NavLink>
            </div>

            {sections.map((section) => (
              <div
                className={`admin-nav__group admin-nav__section${collapsedSections.has(section.label) ? " admin-nav__section--closed" : " admin-nav__section--open"}`}
                key={section.label}
              >
                <button
                  className="admin-nav__section-toggle"
                  type="button"
                  aria-expanded={!collapsedSections.has(section.label)}
                  aria-controls={`admin-nav-${section.label.toLowerCase().replaceAll(" ", "-")}`}
                  onClick={() => toggleSection(section.label)}
                >
                  <AdminIcon name={section.icon} className="admin-nav__section-icon" />
                  <span>{section.label}</span>
                  <AdminIcon name="chevron" className="admin-nav__section-chevron" />
                </button>
                <div
                  className="admin-nav__section-items"
                  id={`admin-nav-${section.label.toLowerCase().replaceAll(" ", "-")}`}
                  hidden={collapsedSections.has(section.label)}
                >
                  {section.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) => (isActive ? "is-active" : undefined)}
                    >
                      <AdminIcon name={item.icon} className="admin-nav__item-icon" />
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}

            <div className="admin-nav__group">
              <p className="admin-nav__label">Personal</p>
              <NavLink
                to="/admin/account"
                className={({ isActive }) => (isActive ? "is-active" : undefined)}
              >
                <AdminIcon name="person" className="admin-nav__item-icon" />
                <span>Your account</span>
              </NavLink>
            </div>
          </nav>

          <div className="admin-sidebar__foot">
            <a className="admin-site-link" href="/" target="_blank" rel="noopener noreferrer">
              View public website <span aria-hidden="true">↗</span>
            </a>
            <div className="admin-userchip">
              <UserInitials name={displayName} />
              <span className="admin-userchip__details">
                <strong>{displayName}</strong>
                <small>{user?.email || "Signed-in staff account"}</small>
              </span>
            </div>
            <button type="button" className="admin-linkbtn" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </aside>

        {menuOpen ? (
          <button
            className="admin-scrim"
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
          />
        ) : null}

        <div className="admin-main" id="admin-main">
          <header className="admin-topbar">
            <button
              className="admin-menutoggle"
              type="button"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-controls="admin-sidebar"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>

            <div className="admin-topbar__heading">
              <span className="admin-topbar__eyebrow">KLB digital workspace</span>
              <div className="admin-topbar__title" aria-live="polite">{title}</div>
            </div>

            <div className="admin-topbar__actions">
              <span className={`role-badge role-badge--${user?.role || "editor"} admin-topbar__role`}>
                {roleLabel}
              </span>
              <a className="admin-topbar__site" href="/" target="_blank" rel="noopener noreferrer">
                View website <span aria-hidden="true">↗</span>
              </a>
            </div>
          </header>

          <main className="admin-content">
            {children || <Outlet />}
          </main>
        </div>
      </div>
    </>
  );
}
