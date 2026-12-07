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
  saveReadingList(next);
  return next;
}

export function saveReadingList(list) {
  window.localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event("klb-reading-list-change"));
}

export function clearReadingList() {
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("klb-reading-list-change"));
}
