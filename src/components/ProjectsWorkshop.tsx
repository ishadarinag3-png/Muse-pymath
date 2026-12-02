/**
 * Projects Workshop (`N`/`U` in the bundle's Projects chunk).
 *
 * The workshop lists both projects (CSV expense report first, then the
 * OOP quiz). There is no per-project route: each project page renders
 * inline in the workshop, and the coding lab links back here.
 */
import { Link } from "react-router-dom";
import { ArrowUpRight, Play } from "lucide-react";
import { useAcademy } from "../lib/progress";
import { LESSON_MAP, PROJECTS, lessonUrl } from "../lib/catalog";
import type { Project } from "../data/types";
import { BilingualText } from "./BilingualText";
import { PageHeader } from "./PageHeader";

function ProjectPage({ project }: { project: Project }) {
  const { state, label } = useAcademy();
  const completed = state.projects.includes(project.id);
  const isQuiz = project.id === "quiz-oop-project";
  return (
    <article className="reader">
      <section className="panel lesson-section">
        <div className="split wrap">
          <h2>{project.title[state.ui]}</h2>
          <Link className="button primary" to={`/python-lab?project=${project.id}`}>
            <Play size={16} aria-hidden="true" />
            {label("Open in coding lab", "ਕੋਡਿੰਗ ਲੈਬ ਵਿੱਚ ਖੋਲ੍ਹੋ")}
          </Link>
        </div>
        <BilingualText text={project.description} />
        <p className={completed ? "feedback correct" : "muted"}>
          {completed
            ? label("Project completed", "Project ਪੂਰਾ ਹੋਇਆ")
            : label(
                "Pass the coding lab tests to complete this project.",
                "Project ਪੂਰਾ ਕਰਨ ਲਈ ਕੋਡਿੰਗ ਲੈਬ ਦੀਆਂ ਜਾਂਚਾਂ ਪਾਸ ਕਰੋ।",
              )}
        </p>
        <h3>{label("Prerequisites", "ਪਹਿਲਾਂ ਕੀ ਸਿੱਖਣਾ ਹੈ")}</h3>
        <ul className="prerequisites">
          {project.requires.map((lessonId) => (
            <li key={lessonId}>
              <Link to={lessonUrl(lessonId)}>
                {LESSON_MAP.get(lessonId)?.title[state.ui]}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel lesson-section">
        <h2>{label("Requirements", "ਲੋੜਾਂ")}</h2>
        <ul className="objectives">
          {project.requirements.map((requirement) => (
            <li key={requirement.en}>
              <BilingualText text={requirement} />
            </li>
          ))}
        </ul>
        <h3>
          {isQuiz
            ? label("Sample interaction", "ਨਮੂਨਾ ਗੱਲਬਾਤ")
            : label("Sample CSV", "ਨਮੂਨਾ CSV")}
        </h3>
        <pre className="code-block" lang="en">
          <code>{project.sample}</code>
        </pre>
        <h3>
          {isQuiz
            ? label("Expected output", "ਉਮੀਦ ਕੀਤਾ Output")
            : label("Expected return value in cents", "ਸੈਂਟ ਵਿੱਚ ਉਮੀਦ ਕੀਤਾ ਵਾਪਸੀ ਮੁੱਲ")}
        </h3>
        <pre className="expected-output" lang="en">
          {project.output}
        </pre>
      </section>
      <section className="panel lesson-section">
        <h2>{label("Implementation guide", "ਬਣਾਉਣ ਦੀ ਰਹਿਨੁਮਾਈ")}</h2>
        <ol className="code-notes">
          {project.guidance.map((step) => (
            <li key={step.en}>
              <BilingualText text={step} />
            </li>
          ))}
        </ol>
        <h3>{label("Starter code", "ਸ਼ੁਰੂਆਤੀ ਕੋਡ")}</h3>
        <pre className="code-block" lang="en">
          <code>{project.code}</code>
        </pre>
        <h3>{label("What the tests check", "ਜਾਂਚਾਂ ਕੀ ਵੇਖਦੀਆਂ ਹਨ")}</h3>
        <ul className="objectives">
          {project.cases.map((testCase) => (
            <li key={testCase.en}>
              <BilingualText text={testCase} />
            </li>
          ))}
        </ul>
        <details className="coding-hint">
          <summary>{label("Show reference solution", "ਹਵਾਲੇ ਵਾਲਾ ਹੱਲ ਦਿਖਾਓ")}</summary>
          <pre className="code-block" lang="en">
            <code>{project.solution}</code>
          </pre>
          <ol className="code-notes">
            {project.walkthrough.map((step) => (
              <li key={step.en}>
                <BilingualText text={step} />
              </li>
            ))}
          </ol>
        </details>
        <Link className="text-link" to={`/python-lab?project=${project.id}`}>
          {label("Test your implementation", "ਆਪਣਾ ਕੋਡ ਜਾਂਚੋ")}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </article>
  );
}

export function ProjectsWorkshop() {
  const { label } = useAcademy();
  return (
    <>
      <PageHeader
        title={label("Projects Workshop", "Projects ਵਰਕਸ਼ਾਪ")}
        description={label(
          "Put your lessons into practice by building and testing a program.",
          "ਪ੍ਰੋਗਰਾਮ ਬਣਾ ਕੇ ਅਤੇ ਜਾਂਚ ਕੇ ਆਪਣੇ ਪਾਠ ਅਮਲ ਵਿੱਚ ਲਿਆਓ।",
        )}
      />
      {PROJECTS.map((project) => (
        <ProjectPage key={project.id} project={project} />
      ))}
    </>
  );
}
