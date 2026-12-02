import { ArrowRight, Bookmark, CircleCheck } from "lucide-react";
import { Link } from "react-router-dom";
import {
  chapterCounts,
  chapterStatus,
  lessonStatus,
  masteryCount,
  resetLesson,
  useAcademy,
} from "../lib/progress";
import { LESSONS, MODULES, PROJECTS, PROJECTS_PATH, lessonUrl } from "../lib/catalog";
import { LessonList } from "./LessonList";
import { PageHeader } from "./PageHeader";

/**
 * `xx` — My Progress: metrics, Chapters section (Phase A: one row per
 * module/chapter with status, green checkmark when Completed, progress
 * bar and "Completed n / total · Mastered m / total"), per-lesson
 * assessment rows (Phase A: Completed state + per-lesson reset), the
 * Projects section and Bookmarks.
 *
 * P1-3 fix: the Projects section renders BOTH projects from the shared
 * PROJECTS array (Phase 1 rendered only the CSV project).
 */
export function ProgressPage() {
  const { label, state, update } = useAcademy();
  const mastered = LESSONS.filter((lesson) => masteryCount(state, lesson.id) === 2).length;
  const bookmarked = LESSONS.filter((lesson) => state.bookmarked.includes(lesson.id));
  return (
    <>
      <PageHeader
        title={label("My Progress", "ਮੇਰੀ ਪ੍ਰਗਤੀ")}
        description={label(
          "Review assessment results and return to saved lessons.",
          "ਮੁਲਾਂਕਣ ਦੇ ਨਤੀਜੇ ਵੇਖੋ ਅਤੇ ਸੰਭਾਲੇ ਪਾਠਾਂ ਵੱਲ ਮੁੜੋ।",
        )}
      />
      <div className="metrics">
        <div className="metric compact">
          <div>
            <span>{label("Lessons started", "ਸ਼ੁਰੂ ਕੀਤੇ ਪਾਠ")}</span>
            <strong>{state.started.length}</strong>
          </div>
        </div>
        <div className="metric compact">
          <div>
            <span>{label("Lessons mastered", "ਪਕੜ ਵਾਲੇ ਪਾਠ")}</span>
            <strong>{mastered}</strong>
          </div>
        </div>
        <div className="metric compact">
          <div>
            <span>{label("Code examples checked", "ਜਾਂਚੀਆਂ ਕੋਡ ਉਦਾਹਰਨਾਂ")}</span>
            <strong>{state.coding.length}</strong>
          </div>
        </div>
      </div>
      <section className="panel lesson-section">
        {/* DRAFT Punjabi — owner to confirm */}
        <h2>{label("Chapters", "ਅਧਿਆਇ")}</h2>
        {MODULES.map((module) => {
          const status = chapterStatus(state, module.id);
          const counts = chapterCounts(state, module.id);
          const statusWord =
            status === "completed"
              ? // DRAFT Punjabi — owner to confirm
                label("Completed", "ਪੂਰਾ ਹੋਇਆ")
              : status === "in-progress"
                ? label("In progress", "ਜਾਰੀ ਹੈ")
                : // DRAFT Punjabi — owner to confirm
                  label("Not started", "ਸ਼ੁਰੂ ਨਹੀਂ ਹੋਇਆ");
          return (
            <div key={module.id} className="progress-row chapter-row">
              <span>{module.title[state.ui]}</span>
              <span className="chapter-status">
                {status === "completed" && <CircleCheck size={16} aria-label={statusWord} />}
                {statusWord}
              </span>
              <progress
                value={counts.completed}
                max={counts.total}
                aria-label={module.title[state.ui] + " " + label("progress", "ਤਰੱਕੀ")}
              />
              <strong>
                {/* DRAFT Punjabi — owner to confirm */}
                {label("Completed", "ਪੂਰੇ")} {counts.completed} / {counts.total} ·{" "}
                {/* DRAFT Punjabi — owner to confirm */}
                {label("Mastered", "ਪਕੜ")} {counts.mastered} / {counts.total}
              </strong>
            </div>
          );
        })}
      </section>
      <section className="panel lesson-section">
        <h2>{label("Lesson assessment results", "ਪਾਠ ਮੁਲਾਂਕਣ ਦੇ ਨਤੀਜੇ")}</h2>
        {LESSONS.map((lesson) => {
          const score = masteryCount(state, lesson.id);
          const lessonState = lessonStatus(state, lesson.id);
          const status =
            lessonState === "mastered"
              ? label("Mastered", "ਪਕੜ ਹੈ")
              : lessonState === "completed"
                ? // DRAFT Punjabi — owner to confirm
                  label("Completed", "ਪੂਰਾ ਹੋਇਆ")
                : lessonState === "in-progress"
                  ? label("In progress", "ਜਾਰੀ ਹੈ")
                  : label("New", "ਨਵਾਂ");
          return (
            <div key={lesson.id} className="progress-row has-reset">
              <Link to={lessonUrl(lesson.id)}>{lesson.title[state.ui]}</Link>
              <span>{status}</span>
              <progress
                value={score}
                max={2}
                aria-label={lesson.title[state.ui] + " " + label("assessment score", "ਮੁਲਾਂਕਣ ਅੰਕ")}
              />
              <strong>{score}/2</strong>
              <button
                type="button"
                className="button secondary small"
                data-lesson-id={lesson.id}
                onClick={() => {
                  if (
                    window.confirm(
                      label(
                        "Reset progress for this lesson? This clears its completed mark and answers.",
                        // DRAFT Punjabi — owner to confirm
                        "ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰਣੀ ਹੈ? ਇਸ ਨਾਲ ਇਸ ਦਾ ਪੂਰਾ ਹੋਣ ਦਾ ਨਿਸ਼ਾਨ ਅਤੇ ਜਵਾਬ ਮਿਟ ਜਾਣਗੇ।",
                      ),
                    )
                  ) {
                    update(resetLesson(state, lesson.id));
                  }
                }}
              >
                {/* DRAFT Punjabi — owner to confirm */}
                {label("Reset", "ਮੁੜ ਸੈੱਟ ਕਰੋ")}
              </button>
            </div>
          );
        })}
      </section>
      <section className="panel lesson-section">
        <h2>{label("Projects", "Projects")}</h2>
        {PROJECTS.map((project) => (
          <div key={project.id} className="split wrap">
            <Link className="text-link" to={PROJECTS_PATH}>
              {project.title[state.ui]}
              <ArrowRight size={16} />
            </Link>
            <strong>
              {state.projects.includes(project.id)
                ? label("Project completed", "Project ਪੂਰਾ ਹੋਇਆ")
                : label("Project available", "Project ਉਪਲਬਧ ਹੈ")}
            </strong>
          </div>
        ))}
      </section>
      <section className="panel lesson-section">
        <h2 className="icon-heading">
          <Bookmark size={20} />
          {label("Bookmarks", "ਬੁੱਕਮਾਰਕ")}
        </h2>
        {bookmarked.length ? (
          <LessonList items={bookmarked} />
        ) : (
          <p className="muted">
            {label("Bookmark a lesson to find it here.", "ਪਾਠ ਇੱਥੇ ਵੇਖਣ ਲਈ ਬੁੱਕਮਾਰਕ ਕਰੋ।")}
          </p>
        )}
      </section>
    </>
  );
}
