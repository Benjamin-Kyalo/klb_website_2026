import { Link } from "react-router-dom";
import { money, safeImagePath } from "../lib/format.js";
import { useEffect, useState } from "react";
import { readReadingList, toggleReadingList } from "../lib/readingList.js";

export default function BookCard({ book, eager = false, badge = "", hideFeatured = false }) {
  const [saved, setSaved] = useState(() => readReadingList().some((item) => item.slug === book.slug));
  useEffect(() => {
    const sync = () => setSaved(readReadingList().some((item) => item.slug === book.slug));
    window.addEventListener("klb-reading-list-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("klb-reading-list-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, [book.slug]);
  const label = badge || (book.new_arrival ? "New" : book.featured && !hideFeatured ? "Featured" : "");
  const priceDisplay = book.price ? money(book.price, book.currency) : "Enquire";
  const priceNote = book.price ? "E-book price where listed · print prices vary" : "Price on request";

  return (
    <article className="book-card">
      <Link className="book-card__link" to={`/books/${book.slug}/`}>
        <div className="book-card__media">
          <img
            className="book-cover"
            src={safeImagePath(book.cover_url || book.cover)}
            alt={`Cover of ${book.title}`}
            width="324"
            height="486"
            loading={eager ? "eager" : "lazy"}
            decoding="async"
          />
          {label ? (
            <span className={`book-card__badge${label === "New" ? " book-card__badge--new" : ""}`}>{label}</span>
          ) : null}
          <span className="book-card__quick">View book</span>
        </div>
        <div className="book-card__body">
          <p className="book-card__eyebrow">
            {book.collection}
            {book.level ? ` · ${book.level}` : ""}
          </p>
          <h3 className="book-card__title">{book.title}</h3>
          <div className="book-card__meta">
            <span>{book.subject}</span>
            <span className="book-card__price">{priceDisplay}</span>
          </div>
        </div>
      </Link>
      <button className="book-card__save" type="button" aria-pressed={saved} aria-label={saved ? `Remove ${book.title} from your reading list` : `Save ${book.title} to your reading list`} title={saved ? "Remove from reading list" : "Save to reading list"} onClick={() => setSaved(toggleReadingList(book).some((item) => item.slug === book.slug))}>
        {saved ? "Saved" : "Save title"}
      </button>
    </article>
  );
}
