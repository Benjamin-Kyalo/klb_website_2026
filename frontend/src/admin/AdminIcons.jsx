const ICON_PATHS = {
  grid: ["M3.5 3.5h7v7h-7z", "M13.5 3.5h7v7h-7z", "M3.5 13.5h7v7h-7z", "M13.5 13.5h7v7h-7z"],
  pages: ["M6 3.5h8l4 4v13H6z", "M14 3.5v4h4", "M9 12h6", "M9 16h6"],
  book: ["M4 19.5A2.5 2.5 0 0 1 6.5 17H20", "M6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3z"],
  news: ["M4 5.5h16v14H4z", "M7 9h10", "M7 12h6", "M7 15h10"],
  briefcase: ["M3 8h18v12H3z", "M8 8V5h8v3", "M3 13h18", "M10 13v2h4v-2"],
  tenders: ["M5 3.5h14v17H5z", "M8 8h8", "M8 12h8", "M8 16h5"],
  resource: ["M5 4h14v16H5z", "M8 8h8", "M8 12h8", "M8 16h5"],
  inbox: ["M4 5h16v14H4z", "M4 14h4l2 3h4l2-3h4"],
  mail: ["M3 5h18v14H3z", "m4 7 8 6 8-6"],
  users: ["M16 20v-1.5a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4V20", "M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7", "M17 4.5a3.5 3.5 0 0 1 0 6.8", "M18 14.5a4 4 0 0 1 2 3.5V20"],
  settings: ["M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7", "M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.9.3l-.2.2h-3.4l-.1-.2a1.7 1.7 0 0 0-1.6-1.1 1.7 1.7 0 0 0-1.6 1.1l-.1.2H5.6l-.2-.2a1.7 1.7 0 0 0-1.9-.3l-.2.1-1.7-2.9.1-.1A1.7 1.7 0 0 0 2 15l-.1-.2v-3.4L2 11.3a1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.7-2.9.2.1a1.7 1.7 0 0 0 1.9-.3l.2-.2H9l.1.2a1.7 1.7 0 0 0 1.6 1.1 1.7 1.7 0 0 0 1.6-1.1l.1-.2h3.4l.2.2a1.7 1.7 0 0 0 1.9.3l.2-.1 1.7 2.9-.1.1a1.7 1.7 0 0 0-.3 1.9l.1.2v3.4z"],
  palette: ["M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H18a3 3 0 0 0 3-3A8.5 8.5 0 0 0 12 3z", "M7.5 10h.01", "M10.5 7h.01", "M15 7.5h.01", "M17 10.5h.01"],
  archive: ["M4 7h16v13H4z", "M3 4h18v3H3z", "M9 11h6"],
  activity: ["M3 12h4l2.2-6 4.1 12 2.2-6H21"],
  image: ["M4 4h16v16H4z", "M7 16l3.5-4 2.5 2.5 2-2 3 3.5", "M9 9h.01"],
  globe: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M3 12h18", "M12 3a14 14 0 0 1 0 18", "M12 3a14 14 0 0 0 0 18"],
  person: ["M19 20a7 7 0 0 0-14 0", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8"],
  list: ["M9 6h11", "M9 12h11", "M9 18h11", "M4 6h.01", "M4 12h.01", "M4 18h.01"],
  chevron: ["m8 10 4 4 4-4"],
};

export default function AdminIcon({ name, size = 16, className = "" }) {
  const paths = ICON_PATHS[name] || ICON_PATHS.grid;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((path) => <path d={path} key={path} />)}
    </svg>
  );
}
