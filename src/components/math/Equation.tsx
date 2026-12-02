import { useEffect, useRef, useState } from "react";
import { renderEquationToString } from "../../lib/katex";
import "../../styles/math.css";

/**
 * KaTeX equation (display mode). Faithful to the bundle's `te`: renders
 * with KaTeX, and a ResizeObserver makes an overflowing equation
 * keyboard-focusable (tabIndex 0) so it can be scrolled.
 *
 * The KaTeX stylesheet (src/styles/math.css, copied from the built
 * bundle) is imported here so it ships with the lazy chunks that use it.
 */
export function Equation({ value }: { value: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setOverflows(el.scrollWidth > el.clientWidth);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    for (const base of el.querySelectorAll(".katex-html > .base")) {
      observer.observe(base);
    }
    return () => observer.disconnect();
  }, [value]);

  return (
    <div
      ref={ref}
      className="equation"
      lang="en"
      tabIndex={overflows ? 0 : undefined}
      dangerouslySetInnerHTML={{ __html: renderEquationToString(value) }}
    />
  );
}
