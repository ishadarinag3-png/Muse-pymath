import type { BilingualText as BilingualTextData } from "../data/types";
import { useAcademy } from "../lib/progress";

/**
 * Renders a bilingual text pair: the Punjabi paragraph first (only when
 * the lesson-language setting is "both"), then the English paragraph,
 * each with its `lang` attribute. Faithful to the bundle's `Yx`.
 */
export function BilingualText({
  text,
  className = "",
}: {
  text: BilingualTextData;
  className?: string;
}) {
  const { state } = useAcademy();
  return (
    <div className={className + " reading"}>
      {state.reading === "both" && <p lang="pa">{text.pa}</p>}
      <p lang="en">{text.en}</p>
    </div>
  );
}
