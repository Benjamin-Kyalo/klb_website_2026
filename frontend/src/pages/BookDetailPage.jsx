import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getBook, getRelatedBooks, getResources, getBookReviews, submitBookReview, requestAvailabilityAlert } from "../lib/api.js";
import { COLLECTION_LABELS, absoluteUrl, money, safeImagePath } from "../lib/format.js";
import Seo, { SITE_URL } from "../lib/seo.js";
import { useSite } from "../context/SiteContext.jsx";
import BookCard from "../components/BookCard.jsx";
import Loading, { ErrorState } from "../components/Loading.jsx";
import ShareActions from "../components/ShareActions.jsx";
import { Arrow } from "../components/Icons.jsx";
import { readReadingList, toggleReadingList } from "../lib/readingList.js";

export default function BookDetailPage() {
  const { slug } = useParams();
  const { settings, features } = useSite();
  const [book, setBook] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [materials, setMaterials] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewMessage, setReviewMessage] = useState("");
  const [alertMessage, setAlertMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setBook(null);
    setRelated([]);

    getBook(slug)
      .then(async (data) => {
        if (cancelled) return;
        setBook(data);
        setSaved(readReadingList().some((item) => item.slug === data.slug));
        getResources({ book: data.slug, teaching_materials: true }).then((rows) => !cancelled && setMaterials(rows || [])).catch(() => {});
        if (features.bookReviews) getBookReviews(data.slug).then((rows) => !cancelled && setReviews(rows || [])).catch(() => {});
        try {
          const list = await getRelatedBooks(data.slug, 4);
          if (!cancelled) {
            setRelated((list || []).filter((item) => item.slug !== data.slug).slice(0, 4));
          }
        } catch {
          /* related titles are optional */
        }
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
  }, [slug, features.bookReviews]);

  if (loading) {
    return (
      <div className="container page-loading">
        <Loading label="Loading book details…" />
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="container page-loading">
        <Seo
          title="Book not found | Kenya Literature Bureau PLC"
          description="That book could not be found in the KLB catalogue."
          path={`/books/${slug}/`}
          noindex
        />
        <ErrorState error={error} title="We could not find that book." />
        <p style={{ textAlign: "center", marginTop: "1rem" }}>
          <Link className="btn btn--secondary" to="/books/">
            Back to the catalogue
          </Link>
        </p>
      </div>
    );
  }

  const collectionLabel = COLLECTION_LABELS[book.collection] || book.collection;
  const contextLabel =
    [collectionLabel, book.level].filter(Boolean).join(" · ") ||
    book.category ||
    "KLB catalogue";
  const description = `${book.title}. ${book.subject || collectionLabel || book.category || "KLB title"} for ${
    book.level || "learners"
  }, published by Kenya Literature Bureau PLC. View details, price and buying options.`;
  const coverImage = book.cover_url ? safeImagePath(book.cover_url) : "";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    url: `${SITE_URL}/books/${book.slug}/`,
    image: coverImage ? absoluteUrl(coverImage, SITE_URL) : undefined,
    description: (book.description || "").slice(0, 500),
    isbn: book.isbn || undefined,
    inLanguage: book.language || undefined,
    publisher: { "@type": "Organization", name: "Kenya Literature Bureau PLC" },
    offers: book.price
      ? {
          "@type": "Offer",
          price: book.price,
          priceCurrency: book.currency || "KES",
          url: book.store_url || `${SITE_URL}/books/${book.slug}/`,
          availability: "https://schema.org/InStock",
        }
      : undefined,
  };

  return (
    <>
      <Seo
        title={`${book.title} | Kenya Literature Bureau PLC`}
        description={description}
        path={`/books/${book.slug}/`}
        image={coverImage || undefined}
        jsonLd={jsonLd}
      />

      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb" style={{ paddingTop: "1.6rem" }}>
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link to="/books/">Books</Link>
          {book.collection ? (
            <>
              <span aria-hidden="true">/</span>
              <Link to={`/books/?collection=${encodeURIComponent(book.collection)}`}>{collectionLabel}</Link>
            </>
          ) : null}
          <span aria-hidden="true">/</span>
          <span aria-current="page">{book.title}</span>
        </nav>

        <div className="book-detail">
          <div className="book-detail__cover">
            <img
              className="book-cover"
              src={safeImagePath(book.cover_url)}
              alt={`Cover of ${book.title}`}
              width="600"
              height="900"
              loading="eager"
              decoding="async"
            />
            <p className="book-detail__cover-note">Cover image from the KLB ebookstore. Actual edition may differ.</p>
          </div>
          <div>
            <p className="book-detail__eyebrow">{contextLabel}</p>
            <h1>{book.title}</h1>
            <p className="book-detail__sub">
              {[book.subject, book.language && `${book.language} edition`, "Published by Kenya Literature Bureau PLC"]
                .filter(Boolean)
                .join(" · ")}
            </p>

            <div className="book-detail__price">
              {book.price ? (
                <>
                  <strong>{money(book.price, book.currency)}</strong>
                  <span>E-book price where listed · print prices vary</span>
                </>
              ) : (
                <>
                  <strong>Enquire</strong>
                  <span>Price on request</span>
                </>
              )}
            </div>

            <div className="book-detail__actions">
              <a
                className="btn btn--primary btn--lg"
                href={book.store_url || settings.ebookstore || "https://klbbooks.com/"}
                rel="noopener"
              >
                {book.store_url ? "Buy this e-book" : "Visit the KLB eBookstore"} ↗
              </a>
              <Link className="btn btn--secondary btn--lg" to={`/contact/?type=order&book=${book.slug}`}>
                Enquire about a print copy
              </Link>
            </div>
            <div className="btn-row">
              <button className="btn btn--secondary" type="button" aria-pressed={saved} onClick={() => setSaved(toggleReadingList(book).some((item) => item.slug === book.slug))}>{saved ? "Remove from reading list" : "Save to reading list"}</button>
              <Link className="btn btn--secondary" to="/reading-list/">View reading list</Link>
            </div>
            {!book.store_url ? (
              <p className="book-detail__cta-note">
                This title does not have its own store link in our catalogue. The button opens the general KLB
                ebookstore, where you can search for the title; confirm e-book availability with customer service.
              </p>
            ) : null}

            <ShareActions title={book.title} path={`/books/${book.slug}/`} label={`Share ${book.title}`} />

            <dl className="meta-list">
              <div>
                <dt>Publisher</dt>
                <dd>Kenya Literature Bureau PLC</dd>
              </div>
              {book.collection ? (
                <div>
                  <dt>Collection</dt>
                  <dd>{collectionLabel}</dd>
                </div>
              ) : null}
              {book.level ? (
                <div>
                  <dt>Level</dt>
                  <dd>{book.level}</dd>
                </div>
              ) : null}
              {book.subject ? (
                <div>
                  <dt>Subject</dt>
                  <dd>{book.subject}</dd>
                </div>
              ) : null}
              {book.language ? (
                <div>
                  <dt>Language</dt>
                  <dd>{book.language}</dd>
                </div>
              ) : null}
              {book.isbn ? (
                <div>
                  <dt>ISBN</dt>
                  <dd>{book.isbn}</dd>
                </div>
              ) : null}
            </dl>

            <div className="book-description">
              <h2>About this book</h2>
              <p>{book.description || "Description available from the KLB ebookstore listing."}</p>
              {features.bookPreviews && book.preview_excerpt ? <details className="book-preview"><summary>Read an approved excerpt</summary><div>{book.preview_excerpt.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div></details> : null}
            </div>

            {features.availabilityAlerts && book.availability_status !== "available" ? <form className="availability-alert" onSubmit={async (event) => { event.preventDefault(); const email = new FormData(event.currentTarget).get("email"); try { const response = await requestAvailabilityAlert(book.slug, email); setAlertMessage(response.detail); } catch (err) { setAlertMessage(err.message); } }}><label>Get an email when this title is marked available<input required name="email" type="email" /></label><button className="btn btn--secondary">Request an alert</button><span role="status">{alertMessage}</span></form> : null}

            {features.teachingMaterials && materials.length ? <section className="book-materials"><h2>Teaching materials</h2><ul>{materials.map((resource) => <li key={resource.id}><a href={resource.file_url}>{resource.title}</a>{resource.description ? <p>{resource.description}</p> : null}</li>)}</ul></section> : null}

            {features.bookReviews ? <section className="book-reviews"><h2>Reader reviews</h2>{reviews.length ? reviews.map((review) => <article key={review.id}><h3>{review.title || `${review.rating} out of 5`}</h3><p>{review.body}</p><small>{review.name}</small></article>) : <p>No reviews have been published for this title.</p>}<form className="form-grid" onSubmit={async (event) => { event.preventDefault(); const payload = Object.fromEntries(new FormData(event.currentTarget)); try { const response = await submitBookReview(book.slug, payload); setReviewMessage(response.detail); event.currentTarget.reset(); } catch (err) { setReviewMessage(err.message); } }}><h3>Send a review for moderation</h3><label>Name<input required name="name" /></label><label>Email (optional)<input type="email" name="email" /></label><label>Rating<select name="rating"><option value="5">5</option><option value="4">4</option><option value="3">3</option><option value="2">2</option><option value="1">1</option></select></label><label>Title<input name="title" /></label><label className="form-grid__full">Review<textarea name="body" minLength="10" maxLength="2000" required rows="4" /></label><button className="btn btn--secondary">Send review</button><span role="status">{reviewMessage}</span></form></section> : null}

            <div className="book-note">
              <strong>Before you order</strong>
              <p>
                This page is compiled from KLB&apos;s public ebookstore listing. Prices are e-book prices where shown
                and may change. Confirm the current print price, edition and availability with customer service on{" "}
                {settings.phone} or <a href={`mailto:${settings.customer_email}`}>{settings.customer_email}</a>.
              </p>
            </div>

            <div className="btn-row" style={{ marginTop: "1.4rem" }}>
              <Link className="btn btn--secondary" to={`/contact/?type=bulk&book=${book.slug}`}>
                Order for a school
              </Link>
              <Link className="btn btn--secondary" to="/resources/#price-lists">
                Price lists
              </Link>
            </div>
          </div>
        </div>
      </div>

      {related.length ? (
        <section className="section section--paper-2">
          <div className="container">
            <div className="section-head reveal is-visible">
              <div className="section-head__text">
                <p className="kicker">Related titles</p>
                <h2>More titles to explore.</h2>
                <p className="muted-meta">Related by subject, level, category or collection.</p>
              </div>
              <div className="section-head__action">
                <Link className="link-arrow" to="/books/">
                  Browse the catalogue <Arrow />
                </Link>
              </div>
            </div>
            <div className="book-grid">
              {related.map((item) => (
                <BookCard book={item} key={item.id} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
