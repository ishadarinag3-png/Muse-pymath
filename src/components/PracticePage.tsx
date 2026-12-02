import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useAcademy, masteryCount } from "../lib/progress";
import { LESSONS, lessonUrl } from "../lib/catalog";
import { PageHeader } from "./PageHeader";

/** `bx` — Practice & Assessments: every lesson links to its #practice section. */
export function PracticePage() {
  const { label, state } = useAcademy();
  return (
    <>
      <PageHeader
        title={label("Practice & Assessments", "ਅਭਿਆਸ ਅਤੇ ਮੁਲਾਂਕਣ")}
        description={label(
          "Choose a lesson to practise a skill and check your understanding.",
          "ਹੁਨਰ ਦਾ ਅਭਿਆਸ ਕਰਨ ਅਤੇ ਸਮਝ ਦੀ ਜਾਂਚ ਲਈ ਪਾਠ ਚੁਣੋ।",
        )}
      />
      <div className="panel lesson-list">
        {LESSONS.map((lesson) => (
          <Link key={lesson.id} className="lesson-row" to={lessonUrl(lesson.id) + "#practice"}>
            <span className="lesson-row-text">
              <strong>{lesson.title[state.ui]}</strong>
              <small>
                {label(
                  "Guided practice, independent practice and assessment",
                  "ਮਾਰਗਦਰਸ਼ਿਤ ਅਭਿਆਸ, ਸੁਤੰਤਰ ਅਭਿਆਸ ਅਤੇ ਮੁਲਾਂਕਣ",
                )}
              </small>
            </span>
            <span className="pill purple">{masteryCount(state, lesson.id)} / 2</span>
            <ArrowRight size={17} />
          </Link>
        ))}
      </div>
    </>
  );
}
