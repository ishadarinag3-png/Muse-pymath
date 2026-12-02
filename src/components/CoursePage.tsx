import { CircleCheck } from "lucide-react";
import type { CourseId } from "../data/types";
import { chapterCounts, chapterStatus, useAcademy } from "../lib/progress";
import { lessonsByModule, modulesByCourse } from "../lib/catalog";
import { LessonList } from "./LessonList";
import { PageHeader } from "./PageHeader";

/** `Ag` — one course page: intro plus one section per module (chapter). */
export function CoursePage({ course }: { course: CourseId }) {
  const { label, state } = useAcademy();
  const title =
    course === "math"
      ? label("Mathematics Academy", "ਗਣਿਤ ਅਕੈਡਮੀ")
      : course === "ml"
        ? label("Machine Learning Academy", "Machine Learning ਅਕੈਡਮੀ")
        : label("Python Academy", "Python ਅਕੈਡਮੀ");
  const description =
    course === "math"
      ? label(
          "Use visual models for fractions, decimals, ratios and equations.",
          "ਭਿੰਨਾਂ, ਦਸ਼ਮਲਵਾਂ, ਅਨੁਪਾਤਾਂ ਅਤੇ ਸਮੀਕਰਨਾਂ ਲਈ ਚਿੱਤਰਾਂ ਵਾਲੇ ਮਾਡਲ ਵਰਤੋ।",
        )
      : course === "ml"
        ? label(
            "Teach a computer from examples: train a model, test it, and spot the traps.",
            "ਉਦਾਹਰਨਾਂ ਤੋਂ Computer ਨੂੰ ਸਿਖਾਓ: Model ਬਣਾਓ, ਇਸ ਦੀ ਜਾਂਚ ਕਰੋ, ਅਤੇ ਜਾਲ ਪਛਾਣੋ।",
          )
        : label(
            "Write your first programs, then use loops, functions and collections.",
            "ਆਪਣੇ ਪਹਿਲੇ ਪ੍ਰੋਗਰਾਮ ਲਿਖੋ, ਫਿਰ Loops, Functions ਅਤੇ Collections ਵਰਤੋ।",
          );
  return (
    <>
      <PageHeader title={title} description={description} />
      {modulesByCourse(course).map((module) => {
        // Phase A: chapter (module) status, green checkmark when
        // Completed, progress bar, and completed/mastered counts.
        const status = chapterStatus(state, module.id);
        const counts = chapterCounts(state, module.id);
        const statusWord =
          status === "completed"
            // DRAFT Punjabi — owner to confirm
            ? label("Completed", "ਪੂਰਾ ਹੋਇਆ")
            : status === "in-progress"
              ? label("In progress", "ਜਾਰੀ ਹੈ")
              // DRAFT Punjabi — owner to confirm
              : label("Not started", "ਸ਼ੁਰੂ ਨਹੀਂ ਹੋਇਆ");
        return (
          <section key={module.id} className="panel lesson-section">
            <div className="split wrap">
              <h2>{module.title[state.ui]}</h2>
              <span
                className={
                  "pill " +
                  (status === "completed" ? "green" : status === "in-progress" ? "purple" : "")
                }
              >
                {status === "completed" && <CircleCheck size={15} />}
                {statusWord}
              </span>
            </div>
            <progress
              value={counts.completed}
              max={counts.total}
              aria-label={module.title[state.ui] + " " + label("progress", "ਤਰੱਕੀ")}
            />
            <p className="muted">
              {/* DRAFT Punjabi — owner to confirm */}
              {label(
                `Completed ${counts.completed} / ${counts.total} · Mastered ${counts.mastered} / ${counts.total}`,
                `ਪੂਰੇ ${counts.completed} / ${counts.total} · ਪਕੜ ${counts.mastered} / ${counts.total}`,
              )}
            </p>
            <LessonList items={lessonsByModule(module.id)} />
          </section>
        );
      })}
    </>
  );
}
