/**
 * Bilingual label hook — the bundle's `K()` hook (`label(en, pa)`), which
 * returns the English string when the UI language is "en" and the Punjabi
 * string otherwise. Re-exported from the provider for convenience.
 */
import { useAcademy } from "./progress";

export function useLabel(): (en: string, pa: string) => string {
  const { label } = useAcademy();
  return label;
}
