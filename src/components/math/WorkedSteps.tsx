import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { WorkedStep } from "../../data/types";
import { useLabel } from "../../lib/label";
import { BilingualText } from "../BilingualText";
import { Equation } from "./Equation";

/**
 * Worked steps (`xi` in the bundle): "Step N of M" with the step's KaTeX
 * expression, a Show/Hide explanation toggle (explanation shown by
 * default), and Previous/Next step buttons. The explanation is bilingual
 * (BilingualText); the step area is aria-live="polite".
 */
export function WorkedSteps({ steps }: { steps: WorkedStep[] }) {
  const label = useLabel();
  const [index, setIndex] = useState(0);
  const [showExplanation, setShowExplanation] = useState(true);
  if (steps.length === 0) return null;
  const step = steps[Math.min(index, steps.length - 1)];
  return (
    <div className="worked">
      <div className="split">
        <strong>
          {label(`Step ${index + 1} of ${steps.length}`, `ਕਦਮ ${index + 1} / ${steps.length}`)}
        </strong>
        <button
          type="button"
          className="text-button"
          onClick={() => setShowExplanation((v) => !v)}
          aria-expanded={showExplanation}
        >
          {showExplanation
            ? label("Hide explanation", "ਵਿਆਖਿਆ ਲੁਕਾਓ")
            : label("Show explanation", "ਵਿਆਖਿਆ ਦਿਖਾਓ")}
        </button>
      </div>
      <div aria-live="polite">
        <Equation value={step.expression} />
        {showExplanation && <BilingualText text={step.explanation} />}
      </div>
      <div className="button-row">
        <button
          type="button"
          className="button secondary"
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {label("Previous step", "ਪਿਛਲਾ ਕਦਮ")}
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={index === steps.length - 1}
          onClick={() => setIndex((i) => i + 1)}
        >
          {label("Next step", "ਅਗਲਾ ਕਦਮ")}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
