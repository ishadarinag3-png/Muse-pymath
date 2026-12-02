import { BookOpen, ChevronRight, CircleCheck, Clock3, CodeXml } from "lucide-react";
import { Link } from "react-router-dom";
import type { Lesson } from "../data/types";
import { useAcademy, isMastered } from "../lib/progress";
import { lessonUrl } from "../lib/catalog";

/**
 * `cy` — lesson list. Each row shows a tile icon (CircleCheck when the
 * lesson is mastered, else BookOpen for maths / CodeXml for Python & ML),
 * the title + description in the UI language, the minutes, and a chevron.
 */
export function LessonList({ items }: { items: Lesson[] }) {
  const { label, state } = useAcademy();
  return (
    <div className="lesson-list">
      {items.map((lesson) => (
        <Link key={lesson.id} className="lesson-row" to={lessonUrl(lesson.id)}>
          <span
            className={"tile-icon " + (lesson.course === "math" ? "purple" : "green")}
          >
            {isMastered(state, lesson.id) ? (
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
          <span className="lesson-time">
            <Clock3 size={15} />
            {lesson.minutes} {label("min", "ਮਿੰਟ")}
          </span>
          <ChevronRight size={17} className="muted" />
        </Link>
      ))}
    </div>
  );
}
