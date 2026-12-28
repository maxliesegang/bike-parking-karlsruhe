import { type ReactNode, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";

const navItems = [
  { href: "/", label: "Übersicht" },
  { href: "/karte", label: "Karte" },
  { href: "/standorte", label: "Standortsuche" },
  { href: "/analyse", label: "Ortsvergleich" },
  { href: "/about", label: "Daten" },
];

export default function Layout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen) return;
    function close() {
      setMobileOpen(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        menuButton.current?.focus();
      }
    }
    router.events.on("routeChangeStart", close);
    document.addEventListener("keydown", handleEscape);
    return () => {
      router.events.off("routeChangeStart", close);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileOpen, router.events]);
  const isActive = (href: string) =>
    href === "/" ? router.pathname === href : router.pathname.startsWith(href);

  return (
    <div className="app-shell">
      <a className="app-skip" href="#main-content">
        Zum Inhalt springen
      </a>
      <header className="app-topbar">
        <div className="kern-container app-topbar__inner">
          <div className="app-brand-row">
            <Link
              className="app-brand"
              href="/"
              onClick={() => setMobileOpen(false)}
              aria-label="Fahrradparken Karlsruhe – zur Übersicht"
            >
              <span className="app-brand__mark" aria-hidden="true">
                P
              </span>
              <span className="app-brand__text">
                <span className="app-brand__title">
                  Fahrradparken Karlsruhe
                </span>
                <span className="app-brand__meta">Karlsruhe und Umland</span>
              </span>
            </Link>
            <button
              className="kern-btn kern-btn--secondary app-nav-toggle"
              type="button"
              ref={menuButton}
              aria-controls="app-navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              <span className="kern-label">
                {mobileOpen ? "Schließen" : "Menü"}
              </span>
            </button>
          </div>

          <nav
            id="app-navigation"
            className="app-nav"
            data-open={mobileOpen}
            aria-label="Hauptnavigation"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                className="app-nav__link"
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="app-main" id="main-content" tabIndex={-1}>
        <div className="kern-container">{children}</div>
      </main>

      <footer className="app-footer">
        <div className="kern-container app-footer__content">
          <span className="app-footnote">
            © OpenStreetMap-Mitwirkende · Stadt Karlsruhe
          </span>
          <Link className="kern-link kern-link--x-small" href="/progress">
            Zeitreihe
          </Link>
          <Link className="kern-link kern-link--x-small" href="/vergleich">
            Quellenvergleich
          </Link>
          <Link className="kern-link kern-link--x-small" href="/about">
            Über die Daten
          </Link>
        </div>
      </footer>
    </div>
  );
}
