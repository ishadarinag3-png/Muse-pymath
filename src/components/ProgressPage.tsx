import { ArrowRight, Bookmark } from "lucide-react";
import { Link } from "react-router-dom";
import { useAcademy, masteryCount } from "../lib/progress";
import { LESSONS, PROJECTS, PROJECTS_PATH, lessonUrl } from "../lib/catalog";
import { LessonList } from "./LessonList";
import { PageHeader } from "./PageHeader";

/**
 * `xx` — My Progress: metrics, per-lesson assessment rows, the Projects
 * section and Bookmarks.
 *
 * P1-3 fix: the Projects section renders BOTH projects from the shared
 * PROJECTS array (Phase 1 rendered only the CSV project).
 */
export function ProgressPage() {
  const { label, state } = useAcademy();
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
        <h2>{label("Lesson assessment results", "ਪਾਠ ਮੁਲਾਂਕਣ ਦੇ ਨਤੀਜੇ")}</h2>
        {LESSONS.map((lesson) => {
          const score = masteryCount(state, lesson.id);
          const status =
            score === 2
              ? label("Mastered", "ਪਕੜ ਹੈ")
              : state.started.includes(lesson.id)
                ? label("In progress", "ਜਾਰੀ ਹੈ")
                : label("New", "ਨਵਾਂ");
          return (
            <div key={lesson.id} className="progress-row">
              <Link to={lessonUrl(lesson.id)}>{lesson.title[state.ui]}</Link>
              <span>{status}</span>
              <progress
                value={score}
                max={2}
                aria-label={lesson.title[state.ui] + " " + label("assessment score", "ਮੁਲਾਂਕਣ ਅੰਕ")}
              />
              <strong>{score}/2</strong>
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
