import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import MediaLightbox from "./MediaLightbox.jsx";
import AccessibilityMenu from "./AccessibilityMenu.jsx";
import { useSite } from "../context/SiteContext.jsx";

export default function Layout({ children }) {
  const { pathname } = useLocation();
  const { settings } = useSite();
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    setShowBackToTop(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    let frame = 0;
    const updateVisibility = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        const visible = window.scrollY > 560;
        setShowBackToTop((current) => (current === visible ? current : visible));
        frame = 0;
      });
    };

    window.addEventListener("scroll", updateVisibility, { passive: true });
    updateVisibility();
    return () => {
      window.removeEventListener("scroll", updateVisibility);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="site-shell">
      <div className="skip-links">
        <a href="#main">Skip to main content</a>
        <a href="#siteHeader">Skip to navigation</a>
        <a href="#siteFooter">Skip to footer</a>
      </div>
      {settings?.maintenance_mode ? (
        <div className="maintenance-notice" role="status">
          <strong>Maintenance notice</strong>
          <span>
            {settings.maintenance_message ||
              "Some parts of the website may be unavailable while we carry out maintenance. Please try again shortly."}
          </span>
        </div>
      ) : null}
      <Header />
      <main id="main" tabIndex={-1} key={pathname} className="page-transition">
        {children}
      </main>
      <Footer />
      <MediaLightbox />
      <AccessibilityMenu />
      <button
        className={`back-to-top${showBackToTop ? " is-visible" : ""}`}
        type="button"
        aria-label="Back to top"
        aria-hidden={!showBackToTop}
        tabIndex={showBackToTop ? 0 : -1}
        disabled={!showBackToTop}
        onClick={() => {
          const reducedMotion =
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
            document.documentElement.classList.contains("a11y-reduced-motion");
          window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
        }}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path d="M12 19V5m-6 6 6-6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </button>
    </div>
  );
}
