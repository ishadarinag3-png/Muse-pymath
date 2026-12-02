/**
 * KaTeX rendering, as the bundle does it (KaTeX 0.16.47):
 * display mode, no throw on error, trust disabled.
 */
import katex from "katex";

export function renderEquationToString(value: string): string {
  return katex.renderToString(value, {
    displayMode: true,
    throwOnError: false,
    trust: false,
  });
}

export function renderInlineEquationToString(value: string): string {
  return katex.renderToString(value, {
    displayMode: false,
    throwOnError: false,
    trust: false,
  });
}
