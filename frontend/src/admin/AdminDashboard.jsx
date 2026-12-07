import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { admin } from "../lib/api.js";
import { formatDate } from "../lib/format.js";
import { useAuth } from "../context/AuthContext.jsx";
import { Alert, Card, PageHead } from "./AdminUI.jsx";

const QUICK_LINKS = [
  { label: "Manage website pages", href: "/admin/pages", module: "pages" },
  { label: "Manage book catalogue", href: "/admin/books", module: "books" },
  { label: "Publish news", href: "/admin/news", module: "news" },
  { label: "Review enquiries", href: "/admin/enquiries", module: "enquiries" },
  { label: "Manage resources", href: "/admin/resources", module: "resources" },
  { label: "Website settings", href: "/admin/settings", module: "settings" },
  { label: "Backup and restore", href: "/admin/backup", module: "backup" },
];

const CHART_COLORS = ["#0875b9", "#e4bd48", "#315f7b", "#74b8dd", "#52866a", "#c77b56", "#8ca7b7", "#a48bb4"];

function sectorPath(start, end) {
  const radius = 96;
  const center = 110;
  const startAngle = start * Math.PI * 2 - Math.PI / 2;
  const endAngle = end * Math.PI * 2 - Math.PI / 2;
  const x1 = center + radius * Math.cos(startAngle);
  const y1 = center + radius * Math.sin(startAngle);
  const x2 = center + radius * Math.cos(endAngle);
  const y2 = center + radius * Math.sin(endAngle);
  const largeArc = end - start > 0.5 ? 1 : 0;
  return `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

function WorkspacePieChart({ items, total }) {
  const positiveItems = items.filter((item) => Number(item.value) > 0);
  let cursor = 0;
  const slices = positiveItems.map((item, index) => {
    const share = Number(item.value) / total;
    const slice = { ...item, start: cursor, end: cursor + share, share, color: item.color || CHART_COLORS[index % CHART_COLORS.length] };
    cursor += share;
    return slice;
  });

  return (
    <div className="admin-pie-chart">
      {slices.length ? (
        <>
          <svg className="admin-pie-chart__graphic" viewBox="0 0 220 220" role="img" aria-labelledby="workspace-pie-title workspace-pie-description">
            <title id="workspace-pie-title">Share of visible records by area</title>
            <desc id="workspace-pie-description">A pie chart comparing the current record counts for areas available to your account.</desc>
            {slices.length === 1 ? (
              <circle cx="110" cy="110" r="96" fill={slices[0].color} />
            ) : slices.map((slice) => (
              <path key={slice.module} d={sectorPath(slice.start, slice.end)} fill={slice.color} stroke="#ffffff" strokeWidth="2" />
            ))}
          </svg>
          <ul className="admin-pie-chart__legend" aria-label="Chart legend">
            {slices.map((slice) => (
              <li key={slice.module}>
                <span className="admin-pie-chart__swatch" style={{ backgroundColor: slice.color }} aria-hidden="true" />
                <Link to={slice.href}>{slice.label}</Link>
                <span className="admin-pie-chart__value">{metric(slice.value)} <small>{(slice.share * 100).toFixed(1)}%</small></span>
              </li>
            ))}
          </ul>
        </>
      ) : <p className="admin-chart__empty">There are no records to compare yet.</p>}
    </div>
  );
}

function metric(value) {
  return value === null || value === undefined ? "Not available" : Number(value).toLocaleString();
}

function StatCard({ to, label, value, detail, alert = false }) {
  return (
    <Link className={`admin-stat${alert ? " admin-stat--alert" : ""}`} to={to}>
      <span className="admin-stat__label">{label}</span>
      <strong>{metric(value)}</strong>
      <span className="admin-stat__detail">{detail}</span>
    </Link>
  );
}

export default function AdminDashboard() {
  const { user, can } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const jobs = [admin.stats()];
    if (can("enquiries", "view")) jobs.push(admin.list("enquiries", { page_size: 5 }));
    else jobs.push(Promise.resolve({ results: [] }));
    if (can("activity", "view")) jobs.push(admin.activity({ page_size: 6 }));
    else jobs.push(Promise.resolve({ results: [] }));

    Promise.all(jobs)
      .then(([statsData, enquiryData, activityData]) => {
        if (cancelled) return;
        setStats(statsData);
        setRecent(enquiryData?.results || []);
        setActivity(activityData?.results || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Dashboard information could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [can]);

  const quickLinks = QUICK_LINKS.filter((item) => can(item.module, "view")).slice(0, 4);
  const canEnquiries = can("enquiries", "view");
  const chartItems = stats
    ? [
        { label: "Books", value: stats.books, module: "books", href: "/admin/books" },
        { label: "Pages", value: stats.pages, module: "pages", href: "/admin/pages" },
        { label: "News", value: stats.news, module: "news", href: "/admin/news" },
        { label: "Enquiries", value: stats.enquiries, module: "enquiries", href: "/admin/enquiries" },
        { label: "Careers", value: stats.careers, module: "careers", href: "/admin/careers" },
        { label: "Tenders", value: stats.tenders, module: "tenders", href: "/admin/tenders" },
        { label: "Resources", value: stats.resources, module: "resources", href: "/admin/resources" },
        { label: "Newsletter subscribers", value: stats.subscribers, module: "subscribers", href: "/admin/subscribers" },
      ].filter((item) => can(item.module, "view") && item.value !== null && item.value !== undefined)
    : [];
  const coloredChartItems = chartItems.map((item, index) => ({
    ...item,
    color: CHART_COLORS[index % CHART_COLORS.length],
  }));
  const chartTotal = coloredChartItems.reduce((total, item) => total + Number(item.value || 0), 0);
  const largestChartItem = coloredChartItems.reduce((largest, item) => (
    Number(item.value || 0) > Number(largest?.value || 0) ? item : largest
  ), null);
  const firstName = user?.display_name?.trim()?.split(/\s+/)[0];
  const today = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="admin-dashboard">
      <PageHead
        eyebrow="Administration overview"
        title={`Welcome back${firstName ? `, ${firstName}` : ""}`}
        lead="Manage KLB website content, publications and communications from one workspace."
        actions={
          can("pages", "edit") ? (
            <Link className="btn btn--primary" to="/admin/pages/home/edit">
              Edit home page
            </Link>
          ) : null
        }
      />

      <div className="admin-dashboard__date-row">
        <span className="admin-dashboard__date-label">Today</span>
        <time dateTime={new Date().toISOString().slice(0, 10)}>{today}</time>
      </div>

      <Alert kind="error" onClose={() => setError("")}>{error}</Alert>

      {loading ? (
        <div className="admin-loading-panel" role="status" aria-live="polite">
          <span className="admin-loading-panel__mark" aria-hidden="true" />
          <div>
            <strong>Loading your workspace</strong>
            <p>Retrieving the latest website information.</p>
          </div>
        </div>
      ) : null}

      {!loading && !stats ? (
        <Card title="Dashboard information is unavailable">
          <p className="admin-lead">The dashboard could not retrieve its summary data. You can still open the sections available to your account using the navigation or quick links below.</p>
        </Card>
      ) : null}

      {stats ? (
        <section className="admin-dashboard__stats" aria-label="Website summary">
          {can("books", "view") ? (
            <StatCard to="/admin/books" label="Published books" value={stats.published_books ?? stats.books} detail="View book catalogue" />
          ) : null}
          {can("pages", "view") ? (
            <StatCard to="/admin/pages" label="Published pages" value={stats.published_pages ?? stats.pages} detail="Manage website pages" />
          ) : null}
          {can("news", "view") ? (
            <StatCard to="/admin/news" label="News items" value={stats.news} detail="Manage announcements" />
          ) : null}
          {canEnquiries ? (
            <StatCard to="/admin/enquiries" label="New enquiries" value={stats.new_enquiries} detail="Review incoming messages" alert={Number(stats.new_enquiries) > 0} />
          ) : null}
        </section>
      ) : null}

      <div className="admin-dashboard__main-grid">
        <div className="admin-dashboard__primary-column">
          {stats && chartItems.length ? (
            <section className="admin-dashboard__chart-section" aria-label="Workspace charts">
              {chartTotal > 0 && largestChartItem ? (
                <p className="admin-chart__insight">
                  {largestChartItem.label} is the largest area, with {metric(largestChartItem.value)} records ({((Number(largestChartItem.value) / chartTotal) * 100).toFixed(1)}% of the {metric(chartTotal)} visible records).
                </p>
              ) : null}
              <div className="admin-dashboard__charts">
                <Card
                  title="Share by area"
                  actions={<span className="admin-chart__total">{metric(chartTotal)} records</span>}
                  className="admin-dashboard__chart-card"
                >
                  <WorkspacePieChart items={coloredChartItems} total={chartTotal} />
                </Card>
                <Card
                  title="Record counts"
                  className="admin-dashboard__chart-card"
                >
                  <p className="admin-chart__description">A direct comparison of current records in each area.</p>
                  <div className="admin-chart" role="list" aria-label="Current record totals by area">
                    {coloredChartItems.map((item) => {
                      const count = Number(item.value) || 0;
                      const share = chartTotal ? (count / chartTotal) * 100 : 0;
                      return (
                        <div className="admin-chart__row" role="listitem" key={item.module}>
                          <Link className="admin-chart__label" to={item.href}>{item.label}</Link>
                          <div className="admin-chart__track" aria-hidden="true">
                            <span style={{ width: `${share}%`, backgroundColor: item.color }} />
                          </div>
                          <strong>{metric(count)}</strong>
                        </div>
                      );
                    })}
                  </div>
                  <p className="admin-chart__footnote">Both charts use current totals. They do not show change over time. Areas you cannot view are excluded.</p>
                </Card>
              </div>
            </section>
          ) : null}

          {canEnquiries ? (
            <Card
              title="Latest enquiries"
              actions={<Link className="btn btn--secondary btn--sm" to="/admin/enquiries">View all enquiries</Link>}
              className="admin-dashboard__enquiries"
            >
              {recent.length ? (
                <div className="table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Contact</th>
                        <th scope="col">Subject</th>
                        <th scope="col">Received</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((item) => (
                        <tr
                          key={item.id}
                          className="admin-table__row--clickable"
                          onClick={() => navigate("/admin/enquiries")}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              navigate("/admin/enquiries");
                            }
                          }}
                          tabIndex={0}
                          role="button"
                          aria-label={`Open enquiries for ${item.name || "website visitor"}`}
                        >
                          <td className="admin-table__title">
                            {item.name || "Website visitor"}
                            <br />
                            <small>{item.email || "No email supplied"}</small>
                          </td>
                          <td>{item.subject || "General enquiry"}</td>
                          <td>{formatDate(item.created_at)}</td>
                          <td>
                            <span className={`badge badge--${item.status === "new" ? "new" : "muted"}`}>
                              {String(item.status || "received").replaceAll("_", " ")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-inline-empty">
                  <strong>No new enquiries to display</strong>
                  <p>Website messages will appear here when they are received.</p>
                </div>
              )}
            </Card>
          ) : null}

          {can("activity", "view") ? (
            <Card
              title="Recent administrative activity"
              className="admin-activity-summary"
              actions={<Link className="btn btn--secondary btn--sm" to="/admin/activity">View activity log</Link>}
            >
              {activity.length ? (
                <ul className="activity-feed">
                  {activity.map((entry) => (
                    <li key={entry.id}>
                      <span className={`activity-dot activity-dot--${entry.action || "default"}`} aria-hidden="true" />
                      <div>
                        <strong>{entry.object_label || entry.module || "Website record"}</strong>
                        <p>
                          {entry.actor_name || "System"} {String(entry.action_label || entry.action || "updated").toLowerCase()} {entry.module || "content"}
                          <span className="activity-time">
                            {formatDate(entry.created_at, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="admin-inline-empty">
                  <strong>No activity recorded yet</strong>
                  <p>Administrative changes will be listed here.</p>
                </div>
              )}
            </Card>
          ) : null}
        </div>

        <aside className="admin-dashboard__side-column" aria-label="Quick access">
          <Card title="Quick access" className="admin-dashboard__quick-actions">
            <ul className="admin-quicklinks">
              {quickLinks.length ? quickLinks.map((item) => (
                <li key={item.href}>
                  <Link to={item.href}>{item.label}</Link>
                </li>
              )) : <li className="muted-meta">No sections are available for this account.</li>}
            </ul>
          </Card>

        </aside>
      </div>
    </div>
  );
}
