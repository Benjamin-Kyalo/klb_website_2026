import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getDigitalLibrary, getEnquiryStatus, getEvents, getResources, getPublicRequestStatus, registerForEvent, sendEnquiry, submitPublicRequest } from "../lib/api.js";
import { clearReadingList, readReadingList, toggleReadingList } from "../lib/readingList.js";
import { useSite } from "../context/SiteContext.jsx";
import { safeImagePath } from "../lib/format.js";

function PageShell({ title, children }) { return <section className="section"><div className="container"><h1>{title}</h1>{children}</div></section>; }

export function ReadingListPage() {
  const [list, setList] = useState(readReadingList);
  useEffect(() => { const refresh = () => setList(readReadingList()); window.addEventListener("klb-reading-list-change", refresh); return () => window.removeEventListener("klb-reading-list-change", refresh); }, []);
  return <PageShell title="Your reading list">
    {!list.length ? <p>Your saved titles will appear here on this device. <Link to="/books/">Browse the catalogue</Link>.</p> : <>
      <ul className="reading-list">{list.map((book) => <li key={book.slug}>{book.cover_url ? <img src={safeImagePath(book.cover_url)} alt="" width="56" /> : null}<Link to={`/books/${book.slug}/`}>{book.title}</Link><button type="button" className="btn btn--secondary" onClick={() => { toggleReadingList(book); setList(readReadingList()); }}>Remove</button></li>)}</ul>
      <Link className="btn btn--primary" to="/request-quote/">Request a bulk quote</Link>
    </>}</PageShell>;
}

export function QuoteRequestPage() {
  const [list, setList] = useState(readReadingList);
  const [form, setForm] = useState({ name: "", email: "", phone: "", organisation: "", message: "" });
  const [result, setResult] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event) { event.preventDefault(); setBusy(true); setError(""); try { const response = await sendEnquiry({ ...form, enquiry_type: "bulk", subject: "Bulk catalogue quote request", message: form.message || "Please provide a quote for the selected catalogue titles.", book_requests: list.map((item) => ({ slug: item.slug, quantity: Number(item.quantity || 1) })) }); setResult(response.enquiry?.tracking_token || ""); clearReadingList(); setList([]); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  return <PageShell title="Request a bulk quote">{result ? <p role="status">Your request has been received. Save this private tracking link: <Link to={`/enquiry-status/${result}/`}>Check enquiry status</Link>.</p> : <form className="form-grid" onSubmit={submit}>
    <p className="form-grid__full">This form sends a quote request to KLB. It does not take payment.</p>
    <label>Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Email<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
    <label>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label><label>School or organisation<input value={form.organisation} onChange={(e) => setForm({ ...form, organisation: e.target.value })} /></label>
    <div className="form-grid__full"><h2>Selected titles</h2>{list.length ? list.map((item) => <label key={item.slug}>{item.title} quantity <input type="number" min="1" max="9999" value={item.quantity || 1} onChange={(e) => { const next = list.map((b) => b.slug === item.slug ? { ...b, quantity: e.target.value } : b); setList(next); localStorage.setItem("klb-reading-list", JSON.stringify(next)); }} /></label>) : <p>No titles selected. <Link to="/books/">Browse the catalogue</Link>.</p>}</div>
    <label className="form-grid__full">Additional details<textarea rows="4" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></label>
    {error ? <p role="alert">{error}</p> : null}<button className="btn btn--primary" disabled={busy || !list.length}>{busy ? "Sending…" : "Send quote request"}</button>
  </form>}</PageShell>;
}

export function DigitalLibraryPage() { const [rows, setRows] = useState([]); const [error, setError] = useState(""); useEffect(() => { getDigitalLibrary().then(setRows).catch((e) => setError(e.message)); }, []); return <PageShell title="Digital library">{error ? <p>{error}</p> : rows.length ? <ul>{rows.map((item) => <li key={item.id}>{item.title} {item.publication_year || ""} {item.file_url ? <a href={item.file_url}>Open publication</a> : ""}</li>)}</ul> : <p>No digital publications are currently listed.</p>}</PageShell>; }

export function EventsPage() { const [rows, setRows] = useState([]); const [error, setError] = useState(""); useEffect(() => { getEvents().then(setRows).catch((e) => setError(e.message)); }, []); return <PageShell title="Events">{error ? <p>{error}</p> : rows.length ? rows.map((item) => <article key={item.id}><h2>{item.title}</h2><p>{item.summary || item.description}</p>{item.starts_at ? <p>{new Date(item.starts_at).toLocaleString()}</p> : null}{item.location ? <p>{item.location}</p> : null}<EventForm event={item} /></article>) : <p>No events are currently listed.</p>}</PageShell>; }
function EventForm({ event }) { const { features } = useSite(); const [message, setMessage] = useState(""); if (!features.eventRegistration || !event.registration_open) return null; return <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); try { const d = await registerForEvent(event.id, Object.fromEntries(f)); setMessage(d.detail); } catch (err) { setMessage(err.message); } }}><input required name="name" placeholder="Name" /><input required name="email" type="email" placeholder="Email" /><button className="btn btn--secondary">Register interest</button><span role="status">{message}</span></form>; }

export function PublishingRequestPage() { const { features } = useSite(); const types = [["manuscript", features.manuscriptRequests], ["permissions", features.permissionsRequests]].filter(([, enabled]) => enabled); const [message, setMessage] = useState(""); const [statusPath, setStatusPath] = useState(""); const [error, setError] = useState(""); if (!types.length) return <PageShell title="Publishing requests"><p>This request form is not currently available.</p></PageShell>; return <PageShell title="Publishing requests"><form className="form-grid" onSubmit={async (e) => { e.preventDefault(); const payload = Object.fromEntries(new FormData(e.currentTarget)); try { const result = await submitPublicRequest(payload); setMessage(result.detail); setStatusPath(result.status_url); } catch (err) { setError(err.message); } }}><label>Request type<select name="request_type">{types.map(([type]) => <option key={type} value={type}>{type === "manuscript" ? "Manuscript submission enquiry" : "Permissions enquiry"}</option>)}</select></label><label>Name<input required name="name" /></label><label>Email<input required type="email" name="email" /></label><label>Organisation<input name="organisation" /></label><label>Subject<input required name="subject" /></label><label>Reference link<input type="url" name="reference_url" /></label><label className="form-grid__full">Details<textarea required name="message" rows="5" /></label><button className="btn btn--primary">Send request</button>{error ? <p role="alert">{error}</p> : null}{message ? <p role="status">{message} {statusPath ? <Link to={statusPath}>Check request status</Link> : null}</p> : null}</form></PageShell>; }

export function RequestStatusPage({ enquiry = false }) { const { token } = useParams(); const [data, setData] = useState(null); const [error, setError] = useState(""); useEffect(() => { (enquiry ? getEnquiryStatus(token) : getPublicRequestStatus(token)).then(setData).catch((e) => setError(e.message)); }, [token, enquiry]); return <PageShell title="Request status">{error ? <p role="alert">{error}</p> : data ? <dl><dt>Subject</dt><dd>{data.subject}</dd><dt>Status</dt><dd>{data.status.replaceAll("_", " ")}</dd><dt>Last updated</dt><dd>{new Date(data.updated_at).toLocaleString()}</dd></dl> : <p>Loading request status…</p>}</PageShell>; }
