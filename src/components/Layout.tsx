/**
 * App shell (`px` in the bundle): sidebar navigation, topbar, search
 * dialog and the storage-unavailable banner, with <Outlet/> content.
 *
 * Sidebar behaviour (faithful): drawer on narrow screens (<=830px) with
 * an overlay, Escape closes and returns focus to the menu button, Tab is
 * trapped among the nav links, the workspace is `inert` while the drawer
 * is open, and the drawer auto-closes when the viewport widens to >=831px.
 * Route changes scroll to the top unless the new URL has a hash.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  BookOpen,
  Braces,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  CodeXml,
  FlaskConical,
  GraduationCap,
  House,
  Languages,
  Map,
  Menu,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Wrench,
  X,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { positionFor, useAcademy } from "../lib/progress";
import { LESSONS, lessonUrl } from "../lib/catalog";

interface NavEntry {
  to: string;
  en: string;
  pa: string;
  icon: LucideIcon;
}

const NAV_GROUPS: { headingEn: string; headingPa: string; links: NavEntry[] }[] = [
  {
    headingEn: "OVERVIEW",
    headingPa: "ਝਲਕ",
    links: [
      { to: "/", en: "Dashboard", pa: "ਡੈਸ਼ਬੋਰਡ", icon: House },
      { to: "/roadmap", en: "Learning Roadmap", pa: "ਸਿੱਖਣ ਦਾ ਨਕਸ਼ਾ", icon: Map },
    ],
  },
  {
    headingEn: "LEARN",
    headingPa: "ਸਿੱਖੋ",
    links: [
      { to: "/mathematics", en: "Mathematics Academy", pa: "ਗਣਿਤ ਅਕੈਡਮੀ", icon: BookOpen },
      { to: "/python", en: "Python Academy", pa: "Python ਅਕੈਡਮੀ", icon: Braces },
      { to: "/ml", en: "Machine Learning Academy", pa: "Machine Learning ਅਕੈਡਮੀ", icon: Braces },
    ],
  },
  {
    headingEn: "LABORATORIES",
    headingPa: "ਲੈਬਾਂ",
    links: [
      { to: "/math-lab", en: "Math Laboratory", pa: "ਗਣਿਤ ਲੈਬ", icon: FlaskConical },
      { to: "/python-lab", en: "Python Coding Lab", pa: "Python ਕੋਡਿੰਗ ਲੈਬ", icon: CodeXml },
      { to: "/practice", en: "Practice & Assessments", pa: "ਅਭਿਆਸ ਅਤੇ ਮੁਲਾਂਕਣ", icon: Sparkles },
      { to: "/projects", en: "Projects Workshop", pa: "Projects ਵਰਕਸ਼ਾਪ", icon: Wrench },
    ],
  },
  {
    headingEn: "PERSONAL",
    headingPa: "ਨਿੱਜੀ",
    links: [
      { to: "/progress", en: "My Progress", pa: "ਮੇਰੀ ਪ੍ਰਗਤੀ", icon: ChartNoAxesColumnIncreasing },
      { to: "/settings", en: "Settings", pa: "ਸੈਟਿੰਗਾਂ", icon: Settings },
    ],
  },
];

/** `fx` — interface-language select (English / ਪੰਜਾਬੀ). */
function LanguageSelect() {
  const { label, state, update } = useAcademy();
  return (
    <label className="language-control">
      <Languages size={16} aria-hidden="true" />
      <span className="sr-only">{label("Interface language", "ਇੰਟਰਫੇਸ ਦੀ ਭਾਸ਼ਾ")}</span>
      <select
        value={state.ui}
        onChange={(event) => {
          const ui = event.target.value === "pa" ? "pa" : "en";
          update({ ui });
        }}
      >
        <option value="en">English</option>
        <option value="pa" lang="pa">
          ਪੰਜਾਬੀ
        </option>
      </select>
      <ChevronDown size={13} className="select-chevron" aria-hidden="true" />
    </label>
  );
}

/**
 * `mx` — search dialog. Matches lesson titles, descriptions and terms
 * (case-insensitive substring). With an empty query every lesson matches,
 * as in the bundle.
 */
function SearchDialog({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const [query, setQuery] = useState("");
  const { label, state } = useAcademy();
  const needle = query.trim().toLowerCase();
  const results = LESSONS.filter((lesson) =>
    [
      lesson.title.en,
      lesson.title.pa,
      lesson.description.en,
      lesson.description.pa,
      ...lesson.terms.map((term) => term.term),
    ].some((text) => text.toLowerCase().includes(needle)),
  );
  return (
    <dialog ref={dialog} className="search-dialog" aria-labelledby="search-title" onClose={() => setQuery("")}>
      <div className="split">
        <h2 id="search-title">{label("Search lessons", "ਪਾਠ ਖੋਜੋ")}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={label("Close search", "ਖੋਜ ਬੰਦ ਕਰੋ")}
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      <input
        autoFocus
        type="search"
        aria-label={label("Search lessons or concepts", "ਪਾਠ ਜਾਂ ਧਾਰਨਾਵਾਂ ਖੋਜੋ")}
        value={query}
        placeholder={label("Search lessons or concepts…", "ਪਾਠ ਜਾਂ ਧਾਰਨਾਵਾਂ ਖੋਜੋ…")}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="search-results" aria-live="polite">
        {results.map((lesson) => (
          <Link key={lesson.id} to={lessonUrl(lesson.id)} onClick={() => dialog.current?.close()}>
            {lesson.title[state.ui]} <ArrowUpRight size={16} />
          </Link>
        ))}
        {!results.length && <p>{label("No matching lessons.", "ਕੋਈ ਪਾਠ ਨਹੀਂ ਮਿਲਿਆ।")}</p>}
      </div>
    </dialog>
  );
}

export function Layout() {
  const location = useLocation();
  const { label, state, update, storageAvailable } = useAcademy();
  const [navOpen, setNavOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const currentNav = NAV_GROUPS.flatMap((group) => group.links).find(
    (entry) => entry.to === location.pathname,
  );

  // Scroll to top on route change, unless the URL carries a hash, and
  // move keyboard focus to the main content so the new page is announced
  // (audit-2 item 4d). With a hash the target handles focus itself (e.g.
  // #practice focuses the practice section), so this effect leaves focus
  // alone. The focus target is #main-content — the same element the skip
  // link points at, not a second focus mechanism. The effect also runs
  // on the first load, where focusing the main content is the same
  // starting point a keyboard user gets from the skip link.
  // Phase B: the scroll-to-top is SKIPPED when the route is a lesson
  // with a saved position — the LessonPage restore effect scrolls to
  // that position instead, and scrolling to top first would fight it.
  // Focus still moves to #main-content (with preventScroll: true, so
  // the focus move itself never moves the scroll position). All other
  // routes, and lessons with no saved position, scroll to top exactly
  // as before. The prevRoute guard keeps state-only re-renders (the
  // effect also depends on state, so it sees the saved position) from
  // re-running the scroll/focus logic.
  const prevRouteRef = useRef("");
  useEffect(() => {
    const routeKey = location.pathname + location.hash;
    if (prevRouteRef.current === routeKey) return;
    prevRouteRef.current = routeKey;
    setNavOpen(false);
    if (!location.hash) {
      const lessonId = location.pathname.startsWith("/lessons/")
        ? location.pathname.slice("/lessons/".length).split("/")[0]
        : "";
      const hasSavedPosition =
        lessonId !== "" && positionFor(state, lessonId) !== undefined;
      if (!hasSavedPosition) window.scrollTo(0, 0);
      document.getElementById("main-content")?.focus({ preventScroll: true });
    }
  }, [location.pathname, location.hash, state]);

  // While the drawer is open: focus the first nav link, and auto-close
  // when the viewport widens to >=831px.
  useEffect(() => {
    if (!navOpen) return;
    const firstLink = sidebarRef.current?.querySelector("nav a");
    if (firstLink instanceof HTMLElement) firstLink.focus();
    const media = window.matchMedia("(min-width: 831px)");
    const onChange = () => {
      if (media.matches) setNavOpen(false);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [navOpen]);

  return (
    <div className="app-shell">
      {/*
        Skip link as a button, not a plain `#main-content` anchor: the
        404.html SPA fallback carries <base href="/Muse-pymath/">, and a
        fragment-only href resolves against that base, so the old anchor
        sent users to the dashboard (/) on every refreshed/deep-linked
        page instead of to the main content. A button focuses <main>
        in place and never navigates. The base tag itself must stay —
        P0-3 (router basename / 404 fallback) depends on it.
      */}
      <button
        type="button"
        className="skip-link"
        onClick={() => document.getElementById("main-content")?.focus()}
      >
        {label("Skip to content", "ਸਮੱਗਰੀ ਉੱਤੇ ਜਾਓ")}
      </button>
      <aside
        ref={sidebarRef}
        className={navOpen ? "sidebar sidebar-open" : "sidebar"}
        id="academy-navigation"
        onKeyDown={(event) => {
          if (!navOpen) return;
          if (event.key === "Escape") {
            setNavOpen(false);
            requestAnimationFrame(() => menuButtonRef.current?.focus());
          }
          if (event.key === "Tab") {
            const links = sidebarRef.current?.querySelectorAll("a");
            if (!links?.length) return;
            const first = links[0];
            const last = links[links.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            }
          }
        }}
      >
        <Link className="brand" to="/">
          <span className="brand-mark">
            <GraduationCap size={24} strokeWidth={2.1} />
          </span>
          <span>
            <strong>PyMath</strong>
            <small>{label("ACADEMY", "ਅਕੈਡਮੀ")}</small>
          </span>
        </Link>
        <nav aria-label={label("Main navigation", "ਮੁੱਖ ਨੈਵੀਗੇਸ਼ਨ")}>
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.links[0].to}>
              <p>{label(group.headingEn, group.headingPa)}</p>
              {group.links.map(({ to, en, pa, icon: Icon }) => (
                <NavLink
                  key={to}
                  end={to === "/"}
                  className="nav-link"
                  to={to}
                  onClick={() => setNavOpen(false)}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  {label(en, pa)}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <Link className="sidebar-profile" to="/settings">
          <span className="avatar">
            <GraduationCap size={18} />
          </span>
          <span>
            <strong>{label("My workspace", "ਮੇਰੀ ਸਿੱਖਣ ਥਾਂ")}</strong>
            <small>{label("Local learner profile", "ਸਥਾਨਕ ਵਿਦਿਆਰਥੀ ਪ੍ਰੋਫ਼ਾਈਲ")}</small>
          </span>
        </Link>
      </aside>
      {navOpen && (
        <button
          type="button"
          className="nav-overlay"
          tabIndex={-1}
          aria-label={label("Close navigation", "ਨੈਵੀਗੇਸ਼ਨ ਬੰਦ ਕਰੋ")}
          onClick={() => {
            setNavOpen(false);
            requestAnimationFrame(() => menuButtonRef.current?.focus());
          }}
        />
      )}
      <div className="workspace" inert={navOpen}>
        <header className="topbar">
          <div className="topbar-left">
            <button
              ref={menuButtonRef}
              type="button"
              className="icon-button menu-button"
              aria-controls="academy-navigation"
              aria-expanded={navOpen}
              aria-label={label("Open navigation", "ਨੈਵੀਗੇਸ਼ਨ ਖੋਲ੍ਹੋ")}
              onClick={() => setNavOpen((v) => !v)}
            >
              <Menu size={22} />
            </button>
            <span className="topbar-title">
              {currentNav
                ? label(currentNav.en, currentNav.pa)
                : label("Lesson reader", "ਪਾਠ ਪੜ੍ਹੋ")}
            </span>
          </div>
          <div className="topbar-controls">
            <button
              type="button"
              className="search-button"
              onClick={() => dialogRef.current?.showModal()}
              aria-label={label("Search lessons", "ਪਾਠ ਖੋਜੋ")}
            >
              <Search size={17} />
              <span>{label("Search lessons…", "ਪਾਠ ਖੋਜੋ…")}</span>
            </button>
            <LanguageSelect />
            <button
              type="button"
              className="icon-button theme-button"
              aria-label={
                state.theme === "light"
                  ? label("Switch to dark mode", "ਗੂੜ੍ਹਾ ਰੰਗ ਚੁਣੋ")
                  : label("Switch to light mode", "ਹਲਕਾ ਰੰਗ ਚੁਣੋ")
              }
              onClick={() =>
                update({ theme: state.theme === "light" ? "dark" : "light" })
              }
            >
              {state.theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </header>
        <main className="main-content" id="main-content" tabIndex={-1}>
          {!storageAvailable && (
            <p role="status" className="feedback retry">
              {label(
                "Browser storage is unavailable. Changes may be lost when you leave.",
                "Browser Storage ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਸਫ਼ਾ ਛੱਡਣ ਤੇ ਬਦਲਾਅ ਗੁਆਚ ਸਕਦੇ ਹਨ।",
              )}
            </p>
          )}
          <Outlet />
        </main>
      </div>
      <SearchDialog dialog={dialogRef} />
    </div>
  );
}
