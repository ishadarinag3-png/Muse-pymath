/**
 * Lesson page (`U` + `LessonRoute` in the bundle's Lesson chunk):
 * breadcrumbs, header with bookmark toggle, all lesson sections, the
 * Practice/Assessment block, and the Previous/Next footer.
 *
 * Faithful behaviours reproduced here:
 * - Breadcrumbs link ML lessons to /python (the bundle's ternary is
 *   course === "math" ? "/mathematics" : "/python") — a known defect,
 *   kept as shipped.
 * - The "Build the CSV expense report" button on `python-csv` links to
 *   /projects (verified from the raw import/export mapping: the button's
 *   `F` is the index chunk's `p` = `cx` = "/projects"; the P1-3 plan's
 *   claim that it is the lab URL is contradicted by the raw code).
 * - P1-3 fix: the four OOP lessons below show a "Build the interactive
 *   quiz" button linking to the LAB deep link
 *   `/python-lab?project=quiz-oop-project` (the plan's intended
 *   behaviour). This deliberately differs from the CSV button, which
 *   keeps linking to /projects as shipped — changing that would be a
 *   behaviour change needing owner approval (see OWNER-TO-CONFIRM).
 * - Mounting a lesson records it as `last` + `started`.
 * - A `#practice` hash scrolls the Practice section into view and focuses it.
 */
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronRight,
  CircleCheck,
  Clock3,
  ExternalLink,
  FlaskConical,
  Lightbulb,
  Play,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { Diagram as DiagramData, Lesson, Question } from "../data/types";
import { useAcademy, chapterCounts, masteryCount, positionFor, recordPosition, resetLesson, toggleCompleted } from "../lib/progress";
import { LESSONS, LESSON_MAP, PROJECTS_PATH, QUIZ_LAB_URL, lessonUrl, lessonsByModule, moduleTitle } from "../lib/catalog";
import { checkAnswer } from "../lib/math";
import { BilingualText } from "./BilingualText";
import { Diagram } from "./math/Diagram";
import { Equation } from "./math/Equation";
import { WorkedSteps } from "./math/WorkedSteps";
import { NotFound } from "./NotFound";

/**
 * OOP lessons that show the quiz-project CTA (P1-3 fix, plan's four-id
 * list; owner to confirm — the two lessons that already mention the
 * project in prose are python-classes-objects and python-oop-example).
 * Punjabi CTA string is a draft for owner confirmation.
 */
const OOP_CTA_LESSONS = [
  "python-classes-objects",
  "python-inheritance",
  "python-inheritance-2",
  "python-oop-example",
];

/**
 * P1-5: maths lessons whose diagrams are `kind:"flow"` (so they get no lab
 * link today) but whose topic is a graphable function of `x` — exactly what
 * the Graph Lab plots. Owner to confirm the list. `trig-graphs-identities`
 * was added by the implementer's pre-patch scan (same trig-graphs topic as
 * `trig-graphs-identities-2`); lessons that already link to a more specific
 * tool keep that link (linear-graph, quadratics, inverse-functions, powers,
 * polynomials, polynomial-products, systems).
 */
const GRAPHING_LESSONS = new Set([
  "trig-graphs-identities",
  "trig-graphs-identities-2",
  "trig-ratios",
  "trig-sine-cosine-rules",
  "second-derivatives-turning-points",
  "quadratic-formula-discriminant",
  "polynomial-basics",
]);

/**
 * Phase B: stable section ids, in RENDER order (the file's definition
 * order is not the render order — "In simple words" renders before
 * "What you'll learn" when present). The saved `section` is the id of
 * the section at the top of the viewport at save time — the section
 * containing the saved scroll position, i.e. the section the restore
 * lands on; "top" (lesson header, before the first section) when no
 * section has started yet. `revision` is the "Revision summary" heading
 * inside the Connection to AI section, which has no section of its own.
 */
const SECTION_IDS = [
  "simple",
  "learn",
  "understand",
  "worked",
  "try-python",
  "practice",
  "assessment",
  "connection-ai",
  "revision",
];

/**
 * Defect 1 fix (live report (c), 2026-12-08; round-2 tolerance,
 * 2026-12-09): the section at the top of the viewport, else "top".
 * The reference line is the viewport TOP, not the midpoint: the old
 * midpoint line named the NEXT section whenever the section at the top
 * was shorter than half the viewport (its top was above the midpoint
 * and the next section's top was below it), so the Dashboard
 * "Stopped in ..." line was one section ahead. The top line names the
 * section containing the saved scroll position — the section the
 * restore lands on. There is no sticky header overlaying the viewport
 * top (the topbar is in-flow, and the CSS has no position:sticky), so
 * the viewport top is the content top and no header offset is needed.
 *
 * Round 2: the round-1 rule used a zero tolerance (`top <= 0`) on the
 * <section> CONTAINER's top, but live scroll positions never land on
 * the exact boundary — a heading that looks "at the top" sits a
 * fraction of a px to ~one wheel notch below the edge, and the heading
 * sits 23 px below its container top on desktop (1 px .panel border +
 * 22 px .lesson-section padding-top) and 14 px below it on <=580 px
 * screens (1 px border + 13 px padding-top in the
 * @media(max-width:580px) rule), so the container top is still
 * positive and the PREVIOUS section won (live 3/3). The tolerance
 * below counts a section once its container top is within 86 px below
 * the edge: 86 px = a heading up to ~100 px below the edge (one wheel
 * notch, the coarsest live landing) minus the 14 px mobile
 * container-to-heading offset — the smaller offset, so the bound
 * covers a full wheel notch on mobile too. On desktop the same 86 px
 * covers headings up to 109 px below the edge (86 + 23). The bound is
 * deliberately below 100 px on the container top: a section whose
 * container top is 100 px below the edge is not "at the top" and must
 * still name the previous section (pinned by test R2f, which only pins
 * the tolerance below 100 — the value itself is pinned by tests
 * R2h–R2l). It also covers the +16 px landing of scrollIntoView() on
 * a section (scroll-margin-top:16px).
 */
/** Container-top tolerance for nearestSectionId() — see the comment above. */
const SECTION_TOP_TOLERANCE_PX = 86;

function nearestSectionId(): string {
  let section = "top";
  for (const id of SECTION_IDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.getBoundingClientRect().top <= SECTION_TOP_TOLERANCE_PX) section = id;
  }
  return section;
}

/**
 * Round-2 breadcrumb fix (live report (d), 2026-12-09): true while the
 * browser is still on this lesson's page. React Router changes
 * window.location.pathname synchronously when navigation starts, while
 * the lesson component stays mounted for a short window afterwards
 * (the navigation commits in a transition) — so a scroll event that
 * lands in that window, e.g. from Layout's route-change
 * window.scrollTo(0, 0) or from the document shrinking and the browser
 * clamping scrollY as the lesson unmounts, can still reach the
 * lesson's auto-save listener. Such a scroll is not reading: saving it
 * would overwrite the genuine stopped position with {section: "top",
 * y: 0}. The check reads window.location.pathname fresh at event time
 * (the location the component rendered with lags behind during the
 * transition) and is basename-agnostic — it only looks at the last two
 * path segments, so it works under "/" and under "/Muse-pymath/".
 * A genuine scroll while still on the lesson (pathname still this
 * lesson's URL) is saved exactly as before.
 */
function isLessonPath(pathname: string, lessonId: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  return (
    parts.length >= 2 &&
    parts[parts.length - 2] === "lessons" &&
    parts[parts.length - 1] === lessonId
  );
}

/** `K` — diagram kind to MathLab `?operation=` value ("" = no lab link). */
function mathLabOperation(diagram: DiagramData, lessonId?: string): string {
  if (lessonId && GRAPHING_LESSONS.has(lessonId)) return "graphing";
  switch (diagram.kind) {
    case "fraction-operation":
      return "fraction-calculate&operator=" + diagram.operator;
    case "decimal-addition":
      return "decimal";
    case "decimal-product":
      return "decimal&operator=multiply";
    case "decimal-quotient":
      return "decimal&operator=divide";
    case "rate":
      return "rates&operator=" + diagram.mode;
    case "signed":
      return "signed";
    case "power":
      return "powers&operator=power";
    case "root":
      return "powers&operator=root";
    case "balance":
      return "equation";
    case "inequality":
      return "inequality";
    case "linear-graph":
      return "linear-graph";
    case "system":
      return "systems";
    case "polynomial":
      return "polynomials";
    case "binomial-product":
      return "polynomial-products&operator=" + diagram.mode;
    case "quadratic":
      return diagram.method === "square" ? "quadratics&operator=square" : "quadratics";
    case "inverse-function":
      return "inverse-functions&operator=" + diagram.mode;
    case "add":
    case "subtract":
    case "fraction":
    case "percentage":
    case "ratio":
      return diagram.kind;
    default:
      return "";
  }
}

/** `E` — one free-text exercise with sticky correctness and attempts. */
function Exercise({
  item,
  lessonId,
  index,
}: {
  item: Question;
  lessonId: string;
  index: number;
}) {
  const promptId = useId();
  const { state, label, update } = useAcademy();
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<boolean | null>(null);
  const stored = state.answers[lessonId]?.[index];
  return (
    <form
      className="exercise"
      onSubmit={(event) => {
        event.preventDefault();
        if (!answer.trim()) return;
        const correct = checkAnswer(answer, item.answer, item.answerKind === "output");
        setResult(correct);
        const previous = state.answers[lessonId]?.[index];
        update({
          answers: {
            ...state.answers,
            [lessonId]: {
              ...state.answers[lessonId],
              [index]: {
                correct: correct || previous?.correct === true,
                attempts: (previous?.attempts ?? 0) + 1,
              },
            },
          },
        });
      }}
    >
      <div id={promptId}>
        <BilingualText text={item.prompt} />
      </div>
      <div className="answer-row">
        <input
          aria-labelledby={promptId}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          required
          maxLength={100}
          autoComplete="off"
          placeholder={label("Your answer", "ਤੁਹਾਡਾ ਜਵਾਬ")}
        />
        <button className="button primary" type="submit">
          {label("Check answer", "ਜਵਾਬ ਜਾਂਚੋ")}
        </button>
      </div>
      <div aria-live="polite">
        {result === true && (
          <div className="feedback correct">
            <strong>{label("Correct", "ਸਹੀ")}</strong>
            <BilingualText text={item.solution} />
          </div>
        )}
        {result === false && (
          <div className="feedback retry">
            <strong>{label("Try again", "ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ")}</strong>
            <BilingualText text={item.hint} />
          </div>
        )}
        {result === null && stored?.correct && (
          <p className="correct">
            {label("Previously answered correctly.", "ਪਹਿਲਾਂ ਸਹੀ ਜਵਾਬ ਦਿੱਤਾ ਗਿਆ।")}
          </p>
        )}
      </div>
      <div className="exercise-help">
        <details>
          <summary>
            <Lightbulb size={14} />
            {label("Hint", "ਇਸ਼ਾਰਾ")}
          </summary>
          <BilingualText text={item.hint} />
        </details>
        <details>
          <summary>{label("Worked solution", "ਪੂਰਾ ਹੱਲ")}</summary>
          <BilingualText text={item.solution} />
        </details>
      </div>
    </form>
  );
}

/** `$` — Practice (first 2 questions) and Assessment (the rest). */
function PracticeAssessment({ lesson }: { lesson: Lesson }) {
  const { state, label } = useAcademy();
  const score = masteryCount(state, lesson.id);
  const headingId = useId();
  return (
    <>
      <section className="panel lesson-section" id="practice" tabIndex={-1}>
        <h2>{label("Practice", "ਅਭਿਆਸ")}</h2>
        {lesson.questions.slice(0, 2).map((question, i) => (
          <div key={i}>
            <h3>
              {/* Audit-2 item 4(c): the heading used to come from position
                  (first = Guided, second = Independent), which mislabelled
                  the second question in the 69 lessons whose first two
                  questions are both "guided" (census over all 160 lessons,
                  2026-12-02). It now comes from question.kind. The first
                  two kinds are only guided/independent anywhere, so any
                  other kind falls back to "Guided exercise". The Punjabi
                  heading strings below are drafts for owner confirmation. */}
              {label(
                question.kind === "independent" ? "Independent practice" : "Guided exercise",
                question.kind === "independent" ? "ਸੁਤੰਤਰ ਅਭਿਆਸ" : "ਮਾਰਗਦਰਸ਼ਿਤ ਅਭਿਆਸ",
              )}
            </h3>
            <Exercise item={question} lessonId={lesson.id} index={i} />
          </div>
        ))}
      </section>
      <section className="panel lesson-section" id="assessment" aria-labelledby={headingId}>
        <div className="split wrap">
          <h2 id={headingId}>{label("Assessment", "ਮੁਲਾਂਕਣ")}</h2>
          <span className={"pill " + (score === 2 ? "green" : "purple")} aria-live="polite">
            {score === 2 ? (
              <>
                <CircleCheck size={15} />
                {label("Lesson mastered", "ਪਾਠ ਉੱਤੇ ਪਕੜ")}
              </>
            ) : (
              label(
                `${score} of 2 assessment items correct`,
                `2 ਵਿੱਚੋਂ ${score} ਜਵਾਬ ਸਹੀ`,
              )
            )}
          </span>
        </div>
        <p className="muted">
          {label(
            "Answer both questions correctly to mark this lesson mastered.",
            "ਪਾਠ ਉੱਤੇ ਪਕੜ ਦਰਜ ਕਰਨ ਲਈ ਦੋਹਾਂ ਸਵਾਲਾਂ ਦੇ ਸਹੀ ਜਵਾਬ ਦਿਓ।",
          )}
        </p>
        {lesson.questions.slice(2).map((question, i) => (
          <Exercise key={i} item={question} lessonId={lesson.id} index={i + 2} />
        ))}
      </section>
    </>
  );
}

/** `U` — the lesson reader. */
function LessonReader({ lesson }: { lesson: Lesson }) {
  const { label, state, update } = useAcademy();
  const { hash } = useLocation();
  const bookmarked = state.bookmarked.includes(lesson.id);
  // Phase A: manual completion + chapter progress (module = chapter).
  // D1 fix (reviewer): the button state is the MANUAL mark only
  // (state.completed), not the derived completion (manual OR mastered).
  // A mastered-but-not-manually-marked lesson shows "Mark as completed"
  // here while its Assessment pill shows "Lesson mastered".
  const completed = state.completed.includes(lesson.id);
  const moduleLessons = lessonsByModule(lesson.module);
  const positionInModule = moduleLessons.findIndex((item) => item.id === lesson.id) + 1;
  const chapterCount = chapterCounts(state, lesson.module);
  const chapterTitle = moduleTitle(lesson.module)?.[state.ui] ?? "";
  const position = LESSONS.indexOf(lesson);
  const previous = LESSONS[position - 1];
  const next = LESSONS[position + 1];
  // Title language: English when the lesson language is "English only",
  // otherwise the UI language.
  const titleLang = state.reading === "en" ? "en" : state.ui;
  const labOperation = mathLabOperation(lesson.diagram, lesson.id);
  const references = [lesson.reference, ...(lesson.furtherReading ?? [])];
  // Phase A (c): set by the per-lesson reset handler so the mount effect
  // below does not immediately re-record this lesson as started/last
  // after a reset (which would undo the reset and the lesson would never
  // return to Not started while still on the page). Consumed once, by
  // the effect run the reset itself triggers.
  const skipNextRecordStarted = useRef(false);
  // Phase B: the scroll saver reads state through this ref so the
  // listener (attached once per lesson) never goes stale, and the
  // restore effect runs once per lesson mount.
  const stateRef = useRef(state);
  const restoredRef = useRef<string | null>(null);
  // Phase B fix: true while a scroll was caused by the restore itself,
  // not by the learner; the auto-save handler consumes it and skips
  // that scroll event, so a restore that lands on a still-clamped y
  // can never be auto-saved over the good saved position.
  const restoringRef = useRef(false);
  const lastWriteRef = useRef(0);
  const lastSavedRef = useRef<{ section: string; y: number } | null>(null);
  const latestRef = useRef<{ section: string; y: number } | null>(null);
  const trailingRef = useRef<number | null>(null);
  // Per-lesson reset two-step confirm (replaces native window.confirm,
  // which never surfaces in the cloud test browser, so the reset could
  // never run): first click arms, second click performs the reset.
  // LessonReader remounts per lesson (key={lesson.id} in LessonRoute),
  // so the armed state cannot leak across lessons; the effect below
  // disarms explicitly as well.
  const [resetArmed, setResetArmed] = useState(false);

  useEffect(() => {
    setResetArmed(false);
  }, [lesson.id]);

  useEffect(() => {
    if (skipNextRecordStarted.current) {
      skipNextRecordStarted.current = false;
      return;
    }
    if (state.last === lesson.id && state.started.includes(lesson.id)) return;
    update({
      last: lesson.id,
      started: state.started.includes(lesson.id)
        ? state.started
        : [...state.started, lesson.id],
    });
  }, [lesson.id, state.last, state.started, update]);

  useEffect(() => {
    stateRef.current = state;
  });

  useEffect(() => {
    if (hash !== "#practice") return;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById("practice");
      el?.scrollIntoView();
      el?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  // Phase B: restore-on-mount. A URL hash wins (the effect above owns
  // it); otherwise, when a saved position exists for this lesson, scroll
  // to it once, instantly (behavior "auto" — never smooth, so reduced
  // motion is respected by not animating). No saved position -> top,
  // exactly as before. The Layout route-change effect skips its own
  // scrollTo(0, 0) for this case, so nothing fights the restore.
  // Fix (live defect 2026-12-05, Worker 1 root cause): the restore used
  // to run exactly once, in one requestAnimationFrame, clamping the
  // saved y against whatever scrollHeight was at that first frame — and
  // the clamped scroll then fired a scroll event that the auto-save
  // treated as a user scroll, persisting the clamped value over the good
  // saved position. The restore now retries every ~100 ms for up to
  // ~2 s until layout has settled (maxScroll grown enough to reach the
  // saved y), and every restore-caused scroll is flagged via
  // restoringRef so the auto-save handler skips it. Retrying stops as
  // soon as the learner scrolls themselves — the restore never fights
  // the user — and the flag is cleared on every exit path (converged,
  // budget spent, user took over, unmount), so a later user scroll is
  // never mistaken for a restore scroll.
  useEffect(() => {
    if (hash) return;
    if (restoredRef.current === lesson.id) return;
    restoredRef.current = lesson.id;
    const saved = positionFor(state, lesson.id);
    if (!saved) return;
    const target = Math.max(saved.y, 0);
    const startedAt = Date.now();
    let stopped = false;
    let finished = false;
    let timer: number | null = null;
    let frame = 0;
    let lastRestoreY: number | null = null;
    // One restore attempt. Returns true when the saved target is
    // reached (or the learner has taken over the scroll, or the effect
    // was cleaned up) — i.e. when no further attempt is needed.
    const doRestore = (): boolean => {
      if (stopped) return true;
      // The learner has moved the scroll themselves: stop, never fight them.
      if (lastRestoreY !== null && window.scrollY !== lastRestoreY) return true;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const y = Math.min(target, maxScroll);
      if (window.scrollY !== y) {
        restoringRef.current = true;
        window.scrollTo({ top: y, left: 0, behavior: "auto" });
        lastRestoreY = y;
      }
      return window.scrollY >= target;
    };
    const schedule = () => {
      if (stopped || finished) return;
      if (doRestore()) {
        finished = true;
        restoringRef.current = false;
        return;
      }
      if (Date.now() - startedAt >= 2000) {
        finished = true;
        restoringRef.current = false;
        return;
      }
      timer = window.setTimeout(schedule, 100);
    };
    frame = requestAnimationFrame(schedule);
    return () => {
      stopped = true;
      if (timer !== null) window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      restoringRef.current = false;
    };
    // Runs once per lesson mount; `state` here is the provider state
    // loaded from storage before the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, hash]);

  // Phase B: auto-save of the reading position. Scroll saves at most
  // once per 1000 ms while scrolling, plus a trailing save when
  // scrolling stops; leaving (unmount / route change / pagehide /
  // visibilitychange to hidden) flushes the latest position immediately.
  // Every save goes through the provider update() with Worker A's
  // recordPosition() patch. A position identical to the last saved one
  // is never written again.
  useEffect(() => {
    const lessonId = lesson.id;
    lastWriteRef.current = 0;
    lastSavedRef.current = null;
    latestRef.current = null;
    if (trailingRef.current !== null) {
      window.clearTimeout(trailingRef.current);
      trailingRef.current = null;
    }
    const saveNow = (pos: { section: string; y: number }) => {
      update(recordPosition(stateRef.current, lessonId, pos.section, pos.y, Date.now()));
      lastWriteRef.current = Date.now();
      lastSavedRef.current = pos;
      latestRef.current = pos;
    };
    const saveThrottled = (pos: { section: string; y: number }) => {
      const last = lastSavedRef.current;
      latestRef.current = pos;
      if (last && last.section === pos.section && last.y === pos.y) return;
      const elapsed = Date.now() - lastWriteRef.current;
      if (elapsed >= 1000) {
        if (trailingRef.current !== null) {
          window.clearTimeout(trailingRef.current);
          trailingRef.current = null;
        }
        saveNow(pos);
        return;
      }
      if (trailingRef.current === null) {
        trailingRef.current = window.setTimeout(() => {
          trailingRef.current = null;
          const pending = latestRef.current;
          if (pending) saveNow(pending);
        }, 1000 - elapsed);
      }
    };
    const flush = () => {
      const latest = latestRef.current;
      if (!latest) return;
      const last = lastSavedRef.current;
      if (last && last.section === latest.section && last.y === latest.y) return;
      if (trailingRef.current !== null) {
        window.clearTimeout(trailingRef.current);
        trailingRef.current = null;
      }
      saveNow(latest);
    };
    const onScroll = () => {
      // A scroll the restore itself caused is not a user scroll: skip
      // it, so a restore that lands on a still-clamped y while layout
      // settles can never be auto-saved over the good saved position.
      // The flag is set just before each restore scrollTo and consumed
      // by the first scroll event after it.
      if (restoringRef.current) {
        restoringRef.current = false;
        return;
      }
      // Round-2 breadcrumb fix (live report (d), 2026-12-09): once
      // navigation has started, stop recording scrolls. The scroll
      // Layout's route-change scrollTo(0, 0) causes — and the scroll
      // the browser fires when it clamps scrollY as the lesson DOM
      // disappears — both arrive while this listener is still attached
      // (the lesson stays mounted briefly after the click), and saving
      // either would overwrite the learner's genuine stopped position
      // with {section: "top", y: 0}. The unmount flush() below still
      // saves the last genuine position from latestRef, so leaving
      // keeps the position instead of destroying it. A genuine scroll
      // while still on the lesson is unaffected: the pathname is still
      // this lesson's URL then, so it is saved exactly as before.
      if (!isLessonPath(window.location.pathname, lessonId)) return;
      saveThrottled({ section: nearestSectionId(), y: window.scrollY });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      if (trailingRef.current !== null) {
        window.clearTimeout(trailingRef.current);
        trailingRef.current = null;
      }
      flush();
    };
  }, [lesson.id, update]);

  return (
    <article className="reader">
      <nav className="breadcrumbs" aria-label={label("Breadcrumb", "ਮਾਰਗ")}>
        <Link to="/">{label("Dashboard", "ਡੈਸ਼ਬੋਰਡ")}</Link>
        <ChevronRight size={15} />
        <Link to={lesson.course === "math" ? "/mathematics" : "/python"}>
          {lesson.course === "math" ? label("Mathematics", "ਗਣਿਤ") : "Python"}
        </Link>
        <ChevronRight size={15} />
        <span aria-current="page" lang={titleLang}>
          {lesson.title[titleLang]}
        </span>
      </nav>
      <div className="reader-header">
        <div className="split wrap">
          <div className="eyebrow">
            {lesson.difficulty === "intermediate"
              ? label("INTERMEDIATE LESSON", "ਮੱਧ-ਪੱਧਰੀ ਪਾਠ")
              : label("BEGINNER LESSON", "ਸ਼ੁਰੂਆਤੀ ਪਾਠ")}{" "}
            <span>·</span>{" "}
            <Clock3 size={15} /> {lesson.minutes} {label("min", "ਮਿੰਟ")}
          </div>
          <div className="button-row">
            <button
              type="button"
              className={"button secondary bookmark-button" + (bookmarked ? " selected" : "")}
              aria-pressed={bookmarked}
              aria-label={
                bookmarked
                  ? label("Remove bookmark", "ਬੁੱਕਮਾਰਕ ਹਟਾਓ")
                  : label("Bookmark lesson", "ਪਾਠ ਬੁੱਕਮਾਰਕ ਕਰੋ")
              }
              onClick={() =>
                update({
                  bookmarked: bookmarked
                    ? state.bookmarked.filter((id) => id !== lesson.id)
                    : [...state.bookmarked, lesson.id],
                })
              }
            >
              <Bookmark size={18} fill={bookmarked ? "currentColor" : "none"} />{" "}
              {bookmarked ? label("Bookmarked", "ਬੁੱਕਮਾਰਕ ਕੀਤਾ") : label("Bookmark", "ਬੁੱਕਮਾਰਕ")}
            </button>
            {/* Phase A (a): manual "Mark as completed". Marked state shows
                "Completed ✓" in green (existing .correct colour); the
                button's action when marked is to un-mark, so its
                accessible label names that action. The state is the
                manual mark only (D1 fix): a mastered-but-not-marked
                lesson shows "Mark as completed" here while its
                Assessment pill shows "Lesson mastered". */}
            <button
              type="button"
              className={"button secondary" + (completed ? " correct" : "")}
              aria-pressed={completed}
              aria-label={
                completed
                  // DRAFT Punjabi — owner to confirm
                  ? label("Mark as not completed", "ਪੂਰਾ ਹੋਇਆ ਹਟਾਓ")
                  // DRAFT Punjabi — owner to confirm
                  : label("Mark as completed", "ਪੂਰਾ ਹੋਇਆ ਦਰਜ ਕਰੋ")
              }
              onClick={() => update(toggleCompleted(state, lesson.id))}
            >
              {completed ? (
                <>
                  <CircleCheck size={18} />{" "}
                  {/* DRAFT Punjabi — owner to confirm */}
                  {label("Completed ✓", "ਪੂਰਾ ਹੋਇਆ ✓")}
                </>
              ) : (
                // DRAFT Punjabi — owner to confirm
                label("Mark as completed", "ਪੂਰਾ ਹੋਇਆ ਦਰਜ ਕਰੋ")
              )}
            </button>
          </div>
        </div>
        <h1 lang={titleLang}>{lesson.title[titleLang]}</h1>
        {state.reading === "both" && (
          <p className="alternate-title" lang={titleLang === "en" ? "pa" : "en"}>
            {lesson.title[titleLang === "en" ? "pa" : "en"]}
          </p>
        )}
        <label className="field inline-field">
          {label("Lesson language", "ਪਾਠ ਦੀ ਭਾਸ਼ਾ")}
          <select
            value={state.reading}
            onChange={(event) => {
              const reading = event.target.value === "en" ? "en" : "both";
              update({ reading });
            }}
          >
            <option value="both">{label("Punjabi + English", "ਪੰਜਾਬੀ + English")}</option>
            <option value="en">{label("English only", "ਸਿਰਫ਼ English")}</option>
          </select>
        </label>
      </div>
      {/* Phase A (b): lesson progress indicator — position within the
          chapter (module = chapter) plus a thin chapter progress bar. */}
      <p className="muted">
        {/* DRAFT Punjabi — owner to confirm */}
        {label(
          `Lesson ${positionInModule} of ${moduleLessons.length} in ${chapterTitle}`,
          `${chapterTitle} ਵਿੱਚ ਪਾਠ ${positionInModule} / ${moduleLessons.length}`,
        )}
      </p>
      <progress
        value={chapterCount.completed}
        max={chapterCount.total}
        aria-label={chapterTitle + " " + label("progress", "ਤਰੱਕੀ")}
      />
      {/*
        simpleExplanation (present on 23 Python lessons; never rendered in
        the bundle — audit-2 item 7): the opening plain-words explanation,
        shown directly under the title, before "What you'll learn".
        Bilingual via BilingualText, like every other lesson section.
        Punjabi heading is a draft for owner confirmation.
      */}
      {lesson.simpleExplanation && (
        <section className="panel lesson-section" id="simple">
          <h2>{label("In simple words", "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ")}</h2>
          <BilingualText text={lesson.simpleExplanation} />
        </section>
      )}
      <section className="panel lesson-section" id="learn">
        <h2>{label("What you’ll learn", "ਤੁਸੀਂ ਕੀ ਸਿੱਖੋਗੇ")}</h2>
        <ul className="objectives">
          {lesson.objectives.map((objective) => (
            <li key={objective.en}>
              <BilingualText text={objective} />
            </li>
          ))}
        </ul>
        <h3>{label("Prerequisites", "ਪਹਿਲਾਂ ਕੀ ਸਿੱਖਣਾ ਹੈ")}</h3>
        {lesson.requires.length ? (
          <ul className="prerequisites">
            {lesson.requires.map((id) => (
              <li key={id}>
                <Link to={lessonUrl(id)} lang={titleLang}>
                  {LESSON_MAP.get(id)?.title[titleLang]}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            {label(
              "Start here. No prior knowledge is required.",
              "ਇੱਥੋਂ ਸ਼ੁਰੂ ਕਰੋ। ਪਹਿਲਾਂ ਕੁਝ ਜਾਣਨ ਦੀ ਲੋੜ ਨਹੀਂ।",
            )}
          </p>
        )}
      </section>
      <section className="panel lesson-section" id="understand">
        <h2>{label("Understand the idea", "ਵਿਚਾਰ ਸਮਝੋ")}</h2>
        <BilingualText text={lesson.intro} />
        <h3>{label("In everyday life", "ਰੋਜ਼ਾਨਾ ਜ਼ਿੰਦਗੀ ਵਿੱਚ")}</h3>
        <BilingualText text={lesson.analogy} />
        <figure className="diagram-panel">
          <Diagram diagram={lesson.diagram} />
          {lesson.equation && <Equation value={lesson.equation} />}
          {labOperation && (
            <figcaption>
              <Link className="text-link" to={"/math-lab?operation=" + labOperation}>
                <FlaskConical size={16} />
                {label("Try it in the math lab", "ਗਣਿਤ ਲੈਬ ਵਿੱਚ ਅਜ਼ਮਾਓ")}
              </Link>
            </figcaption>
          )}
        </figure>
        {lesson.visual && (
          <figure className="diagram-panel">
            <Diagram diagram={{ kind: "svg", svg: lesson.visual }} />
          </figure>
        )}
        <h3>{label("How it works", "ਇਹ ਕਿਵੇਂ ਕੰਮ ਕਰਦਾ ਹੈ")}</h3>
        <BilingualText text={lesson.theory} />
        <h3>{label("Symbols and terminology", "ਚਿੰਨ੍ਹ ਅਤੇ ਸ਼ਬਦਾਵਲੀ")}</h3>
        <dl className="terms">
          {lesson.terms.map((term) => (
            <div key={term.term}>
              <dt>
                <code lang="en">{term.term}</code>
              </dt>
              <dd>
                <BilingualText text={term.meaning} />
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="panel lesson-section" id="worked">
        <h2>{label("Worked example", "ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ")}</h2>
        <WorkedSteps steps={lesson.steps} />
      </section>
      <section className="panel lesson-section" id="try-python">
        <div className="split wrap">
          <h2>{label("Try the idea in Python", "ਵਿਚਾਰ ਨੂੰ Python ਵਿੱਚ ਅਜ਼ਮਾਓ")}</h2>
          <Link className="button primary" to={"/python-lab?lesson=" + lesson.id}>
            <Play size={15} />
            {label("Open in coding lab", "ਕੋਡਿੰਗ ਲੈਬ ਵਿੱਚ ਖੋਲ੍ਹੋ")}
          </Link>
        </div>
        <pre className="code-block" lang="en">
          <code>{lesson.code}</code>
        </pre>
        <h3>{label("Expected output", "ਉਮੀਦ ਕੀਤਾ Output")}</h3>
        <pre className="expected-output" lang="en">
          {lesson.output}
        </pre>
        <ol className="code-notes">
          {lesson.codeNotes.map((note) => (
            <li key={note.en}>
              <BilingualText text={note} />
            </li>
          ))}
        </ol>
        <h3>{label("Common mistake", "ਆਮ ਗਲਤੀ")}</h3>
        <BilingualText text={lesson.mistake} />
      </section>
      <PracticeAssessment lesson={lesson} />
      <section className="panel lesson-section" id="connection-ai">
        <h2>{label("Connection to AI", "AI ਨਾਲ ਸੰਬੰਧ")}</h2>
        <BilingualText text={lesson.connection} />
        <h3 id="revision">{label("Revision summary", "ਦੁਹਰਾਈ ਦਾ ਸਾਰ")}</h3>
        <BilingualText text={lesson.summary} />
        <h3>{label("References", "ਹਵਾਲੇ")}</h3>
        <ul className="lesson-references">
          {references.map((reference) => (
            <li key={reference.url}>
              <a
                className="text-link"
                href={reference.url}
                target="_blank"
                rel="noreferrer"
                lang="en"
              >
                {reference.title}
                <ExternalLink size={15} />
              </a>
            </li>
          ))}
        </ul>
      </section>
      <div className="split wrap reader-footer">
        {previous ? (
          <Link className="button secondary" to={lessonUrl(previous.id)}>
            <ArrowLeft size={16} />
            {label("Previous lesson", "ਪਿਛਲਾ ਪਾਠ")}
          </Link>
        ) : (
          <Link to="/roadmap" className="button secondary">
            <ArrowLeft size={16} />
            {label("Learning roadmap", "ਸਿੱਖਣ ਦਾ ਨਕਸ਼ਾ")}
          </Link>
        )}
        {next && (
          <Link className="button primary" to={lessonUrl(next.id)}>
            {label("Next lesson", "ਅਗਲਾ ਪਾਠ")}
            <ArrowRight size={16} />
          </Link>
        )}
        {lesson.id === "python-csv" && (
          <Link className="button secondary" to={PROJECTS_PATH}>
            {label("Build the CSV expense report", "CSV ਖ਼ਰਚਾ ਰਿਪੋਰਟ ਬਣਾਓ")}
            <ArrowRight size={16} />
          </Link>
        )}
        {OOP_CTA_LESSONS.includes(lesson.id) && (
          <Link className="button secondary" to={QUIZ_LAB_URL}>
            {label("Build the interactive quiz", "Interactive Quiz ਬਣਾਓ")}
            <ArrowRight size={16} />
          </Link>
        )}
      </div>
      {/* Phase A (c): per-lesson reset, visually secondary. Drafts are left
          alone (resetLesson handles it). Two-step in-app confirm — no
          native dialog anywhere on this path: first click arms the
          button, second click performs the reset, Cancel disarms. */}
      <p>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            if (!resetArmed) {
              setResetArmed(true);
              return;
            }
            setResetArmed(false);
            skipNextRecordStarted.current = true;
            // Defect 2 fix (live report (e), 2026-12-08): a confirmed
            // reset must leave the lesson at the top with its saved
            // position gone AND staying gone. resetLesson() deletes the
            // position from state, but the auto-save effect's refs still
            // held the pre-reset bottom position and a pending trailing
            // save would re-write it, and any scroll event after the
            // reset (e.g. the browser clamping scrollY when the cleared
            // answers/mastery UI shrinks the page) re-saved the bottom
            // position — which is why reset #1 cleared but reset #2
            // (completed + mastered) did not. So: drop the stale refs,
            // cancel any pending trailing save, and scroll to the top
            // BEFORE the state update flushes (so a later layout shrink
            // cannot clamp a bottom scroll position). The scroll the
            // reset itself causes is flagged via restoringRef — the
            // Phase B guard — so the auto-save handler skips it; the
            // flag is only set when a scroll actually happens
            // (scrollY !== 0), so a reset at the top cannot swallow the
            // learner's next real scroll. The unmount/pagehide flush
            // is a no-op once latestRef is null.
            lastSavedRef.current = null;
            latestRef.current = null;
            if (trailingRef.current !== null) {
              window.clearTimeout(trailingRef.current);
              trailingRef.current = null;
            }
            if (window.scrollY !== 0) {
              restoringRef.current = true;
              window.scrollTo({ top: 0, left: 0, behavior: "auto" });
            }
            update(resetLesson(state, lesson.id));
          }}
        >
          {/* DRAFT Punjabi — owner to confirm */}
          {resetArmed
            ? label("Click again to confirm", "ਦੁਬਾਰਾ ਕਲਿੱਕ ਕਰਕੇ ਪੁਸ਼ਟੀ ਕਰੋ")
            : label("Reset progress for this lesson", "ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰੋ")}
        </button>
        {resetArmed && (
          <>
            {" "}
            <button
              type="button"
              className="text-button"
              onClick={() => setResetArmed(false)}
            >
              {/* DRAFT Punjabi — owner to confirm */}
              {label("Cancel", "ਰੱਦ ਕਰੋ")}
            </button>
          </>
        )}
      </p>
    </article>
  );
}

/** `X` — lesson route: slug lookup, NotFound on an unknown id. */
export function LessonRoute() {
  const { id } = useParams();
  const lesson = LESSON_MAP.get(id ?? "");
  return lesson ? <LessonReader key={lesson.id} lesson={lesson} /> : <NotFound />;
}
