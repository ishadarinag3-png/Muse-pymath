import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calculator,
  CircleCheck,
  CodeXml,
  Divide,
  FlaskConical,
  Grid2x2,
  Scale,
  Target,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { CourseId } from "../data/types";
import { chapterStatus, isLessonCompleted, masteryCount, positionFor, useAcademy } from "../lib/progress";
import { LESSONS, MODULES, courseMeta, lessonUrl, lessonsByCourse } from "../lib/catalog";
import { HeroDiagram } from "./HeroDiagram";

/** `Eg` — one course card: icon, lesson count, title, blurb, progress. */
function CourseCard({ course }: { course: CourseId }) {
  const { label, state } = useAcademy();
  const isMath = course === "math";
  const lessons = lessonsByCourse(course);
  const completed = lessons.filter((lesson) => masteryCount(state, lesson.id) === 2).length;
  const meta = courseMeta(course);
  const title = label(meta.title.en, meta.title.pa);
  const blurb = isMath
    ? label(
        "From counting objects to fractions and equations.",
        "ਵਸਤੂਆਂ ਗਿਣਨ ਤੋਂ ਭਿੰਨਾਂ ਅਤੇ ਸਮੀਕਰਨਾਂ ਤੱਕ।",
      )
    : course === "ml"
      ? label(
          "Teach a computer from examples, then test what it learned.",
          "ਉਦਾਹਰਨਾਂ ਤੋਂ Computer ਨੂੰ ਸਿਖਾਓ, ਫਿਰ ਜਾਂਚੋ ਕਿ ਇਸ ਨੇ ਕੀ ਸਿੱਖਿਆ।",
        )
      : label(
          "From your first instructions to writing functions.",
          "ਪਹਿਲੀਆਂ ਹਿਦਾਇਤਾਂ ਤੋਂ Functions ਲਿਖਣ ਤੱਕ।",
        );
  return (
    <Link className="course-card panel" to={meta.path}>
      <div className="split">
        <span className={"tile-icon large " + (isMath ? "purple" : "green")}>
          {isMath ? <BookOpen size={24} /> : <CodeXml size={25} />}
        </span>
        <span className="course-count">
          {lessons.length} {label("lessons", "ਪਾਠ")}
        </span>
      </div>
      <h3>{title}</h3>
      <p>{blurb}</p>
      <div className="course-footer">
        <progress aria-label={title + " " + label("progress", "ਤਰੱਕੀ")} value={completed} max={lessons.length} />
        <span>
          {completed}/{lessons.length}
        </span>
        <ArrowRight size={17} />
      </div>
    </Link>
  );
}

/**
 * Phase B: bilingual names for the saved section ids (same strings as
 * the lesson-page headings). A stored section id with no entry here
 * (e.g. from an older build) shows no stopped line rather than a raw id.
 * Punjabi strings are drafts for owner confirmation.
 */
const SECTION_LABELS: Record<string, [string, string]> = {
  // DRAFT Punjabi — owner to confirm
  top: ["Top of the lesson", "ਪਾਠ ਦੀ ਸ਼ੁਰੂਆਤ"],
  simple: ["In simple words", "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ"],
  learn: ["What you’ll learn", "ਤੁਸੀਂ ਕੀ ਸਿੱਖੋਗੇ"],
  understand: ["Understand the idea", "ਵਿਚਾਰ ਸਮਝੋ"],
  worked: ["Worked example", "ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ"],
  "try-python": ["Try the idea in Python", "ਵਿਚਾਰ ਨੂੰ Python ਵਿੱਚ ਅਜ਼ਮਾਓ"],
  practice: ["Practice", "ਅਭਿਆਸ"],
  assessment: ["Assessment", "ਮੁਲਾਂਕਣ"],
  "connection-ai": ["Connection to AI", "AI ਨਾਲ ਸੰਬੰਧ"],
  revision: ["Revision summary", "ਦੁਹਰਾਈ ਦਾ ਸਾਰ"],
};

/** `yx` — the dashboard: hero, 6 metrics, course cards, 6 lab links. */
export function Dashboard() {
  const { label, state } = useAcademy();
  // Phase A: completion and mastery are separate numbers. "Completed" is a
  // lesson the learner marked completed OR mastered (mastered implies
  // completed for counting); "Mastered" is assessment 2/2 only.
  const completed = LESSONS.filter((lesson) => isLessonCompleted(state, lesson.id)).length;
  const mastered = LESSONS.filter((lesson) => masteryCount(state, lesson.id) === 2).length;
  const chaptersCompleted = MODULES.filter(
    (module) => chapterStatus(state, module.id) === "completed",
  ).length;
  const attempts = Object.values(state.answers)
    .flatMap(Object.values)
    .reduce((sum, answer) => sum + (answer?.attempts ?? 0), 0);
  const nextLesson =
    LESSONS.find((lesson) => lesson.id === state.last && masteryCount(state, lesson.id) < 2) ??
    LESSONS.find((lesson) => masteryCount(state, lesson.id) < 2) ??
    LESSONS[0];
  const cta =
    completed === LESSONS.length
      ? label("Review lessons", "ਪਾਠ ਦੁਹਰਾਓ")
      : state.last
        ? label("Continue learning", "ਸਿੱਖਣਾ ਜਾਰੀ ਰੱਖੋ")
        : label("Start learning", "ਸਿੱਖਣਾ ਸ਼ੁਰੂ ਕਰੋ");
  // Phase B: where the learner stopped in the last lesson — the saved
  // section name plus the last-activity date. Shown only in the Continue
  // hero, only when a position is actually saved for state.last. The
  // date is a short UTC date so it renders the same in every timezone.
  const stopped = state.last ? positionFor(state, state.last) : undefined;
  const stoppedSection = stopped ? SECTION_LABELS[stopped.section] : undefined;
  const stoppedDate = stopped
    ? new Date(stopped.at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      })
    : undefined;

  const labLinks = [
    {
      to: "/math-lab",
      icon: <FlaskConical size={19} />,
      colour: "purple",
      title: label("Addition & subtraction", "ਜੋੜ ਅਤੇ ਘਟਾਓ"),
      text: label(
        "Move counters and jump along a number line.",
        "ਟੋਕਨ ਹਿਲਾਓ ਅਤੇ ਸੰਖਿਆ ਰੇਖਾ ਉੱਤੇ ਕਦਮ ਲਓ।",
      ),
    },
    {
      to: "/python-lab",
      icon: <CodeXml size={20} />,
      colour: "green",
      title: label("Python coding lab", "Python ਕੋਡਿੰਗ ਲੈਬ"),
      text: label("Run a program and inspect its output.", "ਪ੍ਰੋਗਰਾਮ ਚਲਾਓ ਅਤੇ Output ਵੇਖੋ।"),
    },
    {
      to: "/math-lab?operation=fraction",
      icon: <Divide size={19} />,
      colour: "purple",
      title: label("Fraction bars", "ਭਿੰਨਾਂ ਦੀਆਂ ਪੱਟੀਆਂ"),
      text: label(
        "Shade equal parts and compare equivalent fractions.",
        "ਬਰਾਬਰ ਹਿੱਸੇ ਰੰਗੋ ਅਤੇ ਬਰਾਬਰ ਮੁੱਲ ਵਾਲੀਆਂ ਭਿੰਨਾਂ ਦੀ ਤੁਲਨਾ ਕਰੋ।",
      ),
    },
    {
      to: "/math-lab?operation=equation",
      icon: <Scale size={19} />,
      colour: "purple",
      title: label("Equation balance", "ਸਮੀਕਰਨ ਦੀ ਤੱਕੜੀ"),
      text: label(
        "Find x and verify the solution by substitution.",
        "x ਲੱਭੋ ਅਤੇ ਮੁੱਲ ਰੱਖ ਕੇ ਹੱਲ ਦੀ ਜਾਂਚ ਕਰੋ।",
      ),
    },
    {
      to: "/math-lab?operation=fraction-calculate",
      icon: <Calculator size={19} />,
      colour: "purple",
      title: label("Fraction calculator", "ਭਿੰਨਾਂ ਦਾ ਕੈਲਕੁਲੇਟਰ"),
      text: label(
        "Work through all four operations with exact fractions.",
        "ਸਹੀ ਭਿੰਨਾਂ ਨਾਲ ਚਾਰੇ ਕਿਰਿਆਵਾਂ ਦੇ ਕਦਮ ਵੇਖੋ।",
      ),
    },
    {
      to: "/math-lab?operation=decimal",
      icon: <Grid2x2 size={19} />,
      colour: "purple",
      title: label("Decimal place value", "ਦਸ਼ਮਲਵ ਸਥਾਨ-ਮੁੱਲ"),
      text: label(
        "Align decimal points and see the exact sum.",
        "ਦਸ਼ਮਲਵ ਬਿੰਦੂ ਇਕਸਾਰ ਕਰੋ ਅਤੇ ਸਹੀ ਜੋੜ ਵੇਖੋ।",
      ),
    },
  ];

  return (
    <div className="dashboard">
      <div className="page-intro">
        <h1>{label("Welcome to your academy", "ਤੁਹਾਡੀ ਅਕੈਡਮੀ ਵਿੱਚ ਜੀ ਆਇਆਂ ਨੂੰ")}</h1>
        <p>
          {label(
            "Learn mathematics, Python and machine learning, one step at a time.",
            "ਗਣਿਤ, Python ਅਤੇ Machine Learning ਇੱਕ-ਇੱਕ ਕਦਮ ਕਰ ਕੇ ਸਿੱਖੋ।",
          )}
        </p>
      </div>
      <section className="hero">
        <div className="hero-copy">
          <span className="hero-kicker">
            <span />
            {label("BEGINNER LEARNING PATH", "ਸ਼ੁਰੂਆਤੀ ਸਿੱਖਣ ਦਾ ਮਾਰਗ")}
          </span>
          <h2>{label("Small steps. Strong foundations.", "ਛੋਟੇ ਕਦਮਾਂ ਨਾਲ ਮਜ਼ਬੂਤ ਨੀਂਹ")}</h2>
          <p>
            {label(
              "Count your first objects, solve a problem, and see the same idea run in Python.",
              "ਪਹਿਲੀਆਂ ਵਸਤੂਆਂ ਗਿਣੋ, ਇੱਕ ਸਵਾਲ ਹੱਲ ਕਰੋ ਅਤੇ ਉਹੀ ਵਿਚਾਰ Python ਵਿੱਚ ਚਲਾ ਕੇ ਵੇਖੋ।",
            )}
          </p>
          <Link className="button primary" to={lessonUrl(nextLesson.id)}>
            {cta} <ArrowRight size={17} />
          </Link>
          {stopped && stoppedSection && stoppedDate && (
            <p className="muted">
              {/* DRAFT Punjabi — owner to confirm */}
              {label("Stopped in", "ਰੁਕੇ ਹੋਏ")}{" "}
              {label(stoppedSection[0], stoppedSection[1])}
              {" · "}
              {stoppedDate}
            </p>
          )}
        </div>
        <HeroDiagram />
      </section>
      <section className="metrics" aria-label={label("Learning overview", "ਸਿੱਖਣ ਦੀ ਝਲਕ")}>
        <div className="metric">
          <span className="tile-icon purple">
            <BookOpen size={19} />
          </span>
          <div>
            <span>{label("Lessons completed", "ਪੂਰੇ ਪਾਠ")}</span>
            <strong>
              {completed}
              <small> / {LESSONS.length}</small>
            </strong>
          </div>
        </div>
        <div className="metric">
          <span className="tile-icon green">
            <CircleCheck size={19} />
          </span>
          <div>
            <span>{label("Lessons mastered", "ਪਕੜ ਵਾਲੇ ਪਾਠ")}</span>
            <strong>
              {mastered}
              <small> / {LESSONS.length}</small>
            </strong>
          </div>
        </div>
        <div className="metric">
          <span className="tile-icon green">
            <Target size={20} />
          </span>
          <div>
            <span>{label("Practice attempts", "ਅਭਿਆਸ ਦੀਆਂ ਕੋਸ਼ਿਸ਼ਾਂ")}</span>
            <strong>{attempts}</strong>
          </div>
        </div>
        <div className="metric">
          <span className="tile-icon peach">
            <TrendingUp size={20} />
          </span>
          <div>
            <span>{label("Overall progress", "ਕੁੱਲ ਤਰੱਕੀ")}</span>
            <strong>{Math.round((completed / LESSONS.length) * 100)}%</strong>
          </div>
        </div>
        <div className="metric">
          <span className="tile-icon purple">
            <Grid2x2 size={19} />
          </span>
          <div>
            {/* DRAFT Punjabi — owner to confirm */}
            <span>{label("Chapters completed", "ਪੂਰੇ ਅਧਿਆਇ")}</span>
            <strong>
              {chaptersCompleted}
              <small> / {MODULES.length}</small>
            </strong>
          </div>
        </div>
        <div className="metric">
          <span className="tile-icon purple">
            <BookOpen size={19} />
          </span>
          <div>
            {/* DRAFT Punjabi — owner to confirm */}
            <span>{label("Chapters remaining", "ਬਾਕੀ ਅਧਿਆਇ")}</span>
            <strong>{MODULES.length - chaptersCompleted}</strong>
          </div>
        </div>
      </section>
      <section className="dashboard-block">
        <div className="section-heading">
          <div>
            <h2>{label("Explore your courses", "ਆਪਣੇ ਕੋਰਸ ਵੇਖੋ")}</h2>
            <p>{label("Build confidence in three connected subjects.", "ਤਿੰਨ ਜੁੜੇ ਵਿਸ਼ਿਆਂ ਵਿੱਚ ਆਪਣੀ ਸਮਝ ਵਧਾਓ।")}</p>
          </div>
          <Link className="text-link" to="/roadmap">
            {label("View roadmap", "ਨਕਸ਼ਾ ਵੇਖੋ")}
            <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="course-grid">
          <CourseCard course="math" />
          <CourseCard course="python" />
          <CourseCard course="ml" />
        </div>
      </section>
      <section className="dashboard-block">
        <div className="section-heading">
          <div>
            <h2>{label("Try a laboratory", "ਲੈਬ ਅਜ਼ਮਾਓ")}</h2>
          </div>
        </div>
        <div className="course-grid">
          {labLinks.map((link) => (
            <Link key={link.to} className="lab-link panel" to={link.to}>
              <span className={"tile-icon " + link.colour}>{link.icon}</span>
              <span>
                <strong>{link.title}</strong>
                <small>{link.text}</small>
              </span>
              <ArrowRight size={17} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
