import { BookOpen, ChevronRight, CircleCheck, Clock3, CodeXml } from "lucide-react";
import { Link } from "react-router-dom";
import type { Lesson } from "../data/types";
import { useAcademy, isLessonCompleted, isMastered } from "../lib/progress";
import { lessonUrl } from "../lib/catalog";

/**
 * `cy` — lesson list. Each row shows a tile icon (CircleCheck when the
 * lesson is mastered, else BookOpen for maths / CodeXml for Python & ML),
 * the title + description in the UI language, the minutes, and a chevron.
 * Phase A: a manually completed (but not yet mastered) lesson also gains
 * a green completed indicator (CircleCheck + "Completed"); mastered
 * lessons keep the mastered tile icon as today.
 */
export function LessonList({ items }: { items: Lesson[] }) {
  const { label, state } = useAcademy();
  return (
    <div className="lesson-list">
      {items.map((lesson) => {
        const mastered = isMastered(state, lesson.id);
        const completed = isLessonCompleted(state, lesson.id);
        return (
          <Link key={lesson.id} className="lesson-row" to={lessonUrl(lesson.id)}>
            <span
              className={"tile-icon " + (lesson.course === "math" ? "purple" : "green")}
            >
              {mastered ? (
                <CircleCheck size={19} />
              ) : lesson.course === "math" ? (
                <BookOpen size={19} />
              ) : (
                <CodeXml size={19} />
              )}
            </span>
            <span className="lesson-row-text">
              <strong>{lesson.title[state.ui]}</strong>
              <small>{lesson.description[state.ui]}</small>
            </span>
            {completed && !mastered && (
              <span className="pill green">
                <CircleCheck size={15} />
                {/* DRAFT Punjabi — owner to confirm */}
                {label("Completed", "ਪੂਰਾ ਹੋਇਆ")}
              </span>
            )}
            <span className="lesson-time">
              <Clock3 size={15} />
              {lesson.minutes} {label("min", "ਮਿੰਟ")}
            </span>
            <ChevronRight size={17} className="muted" />
          </Link>
        );
      })}
    </div>
  );
}
