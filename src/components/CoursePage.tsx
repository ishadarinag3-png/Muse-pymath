import type { CourseId } from "../data/types";
import { useAcademy } from "../lib/progress";
import { lessonsByModule, modulesByCourse } from "../lib/catalog";
import { LessonList } from "./LessonList";
import { PageHeader } from "./PageHeader";

/** `Ag` — one course page: intro plus one section per module. */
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
      {modulesByCourse(course).map((module) => (
        <section key={module.id} className="panel lesson-section">
          <h2>{module.title[state.ui]}</h2>
          <LessonList items={lessonsByModule(module.id)} />
        </section>
      ))}
    </>
  );
}
