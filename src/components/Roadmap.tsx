import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { lessonStatus, useAcademy } from "../lib/progress";
import { LESSONS, LESSON_MAP, lessonUrl } from "../lib/catalog";
import { PageHeader } from "./PageHeader";

/** `vx` — the roadmap: all 160 lessons in order, with prerequisite links. */
export function Roadmap() {
  const { label, state } = useAcademy();
  return (
    <>
      <PageHeader
        title={label("Learning Roadmap", "ਸਿੱਖਣ ਦਾ ਨਕਸ਼ਾ")}
        description={label(
          "Follow the prerequisite links, or open any lesson to review it.",
          "ਪਹਿਲੇ ਲੋੜੀਂਦੇ ਪਾਠਾਂ ਦੀਆਂ ਕੜੀਆਂ ਵਰਤੋ ਜਾਂ ਦੁਹਰਾਈ ਲਈ ਕੋਈ ਵੀ ਪਾਠ ਖੋਲ੍ਹੋ।",
        )}
      />
      <ol className="roadmap-grid">
        {LESSONS.map((lesson) => {
          // Phase A: each lesson row shows its status as a small pill.
          // Mastered keeps its existing meaning (assessment 2/2).
          const status = lessonStatus(state, lesson.id);
          const statusWord =
            status === "mastered"
              ? label("Mastered", "ਪਕੜ ਹੈ")
              : status === "completed"
                ? // DRAFT Punjabi — owner to confirm
                  label("Completed", "ਪੂਰਾ ਹੋਇਆ")
                : status === "in-progress"
                  ? label("In progress", "ਜਾਰੀ ਹੈ")
                  : // DRAFT Punjabi — owner to confirm
                    label("Not started", "ਸ਼ੁਰੂ ਨਹੀਂ ਹੋਇਆ");
          const pillClass =
            "pill " +
            (status === "mastered" || status === "completed"
              ? "green"
              : status === "in-progress"
                ? "purple"
                : "");
          return (
            <li key={lesson.id} className="panel roadmap-item">
              <small>
                {lesson.course === "math"
                  ? label("MATHEMATICS", "ਗਣਿਤ")
                  : lesson.course === "ml"
                    ? label("MACHINE LEARNING", "ਮਸ਼ੀਨ ਲਰਨਿੰਗ")
                    : "PYTHON"}
              </small>
              <h2>
                <Link to={lessonUrl(lesson.id)}>
                  {lesson.title[state.ui]}
                  <ArrowRight size={17} />
                </Link>
              </h2>
              <p>{lesson.description[state.ui]}</p>
              <p>
                <span className={pillClass}>{statusWord}</span>
              </p>
              <div className="requires">
                {label("Prerequisites", "ਪਹਿਲਾਂ ਸਿੱਖੋ")}
                {lesson.requires.length ? (
                  lesson.requires.map((id) => (
                    <Link key={id} to={lessonUrl(id)}>
                      {LESSON_MAP.get(id)?.title[state.ui]}
                    </Link>
                  ))
                ) : (
                  <span className="pill green">{label("Start here", "ਇੱਥੋਂ ਸ਼ੁਰੂ ਕਰੋ")}</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
