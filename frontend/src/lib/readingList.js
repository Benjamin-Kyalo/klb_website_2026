const KEY = "klb-reading-list";

export function readReadingList() {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value.filter((item) => item?.slug && item?.title) : [];
  } catch {
    return [];
  }
}

export function toggleReadingList(book) {
  const list = readReadingList();
  const exists = list.some((item) => item.slug === book.slug);
  const next = exists ? list.filter((item) => item.slug !== book.slug) : [...list, { slug: book.slug, title: book.title, isbn: book.isbn || "", cover_url: book.cover_url || book.cover || "" }];
  window.localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("klb-reading-list-change"));
  return next;
}

export function clearReadingList() {
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("klb-reading-list-change"));
}
