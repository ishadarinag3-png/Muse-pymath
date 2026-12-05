/**
 * Learner progress state — the single localStorage key
 * "py-math-academy.v1", with the bundle's exact loader/sanitizer behaviour
 * (`dx()` in the v12 bundle) and save-on-change.
 *
 * Existing learners' data MUST survive: the key, the schema and the
 * sanitizer rules below are the shipped ones, unchanged.
 *
 * Sanitizer rules (faithful to the bundle):
 * - ui: "pa" or "en" (anything else -> "en")
 * - reading: "en" or "both" (anything else -> "both")
 * - theme: "dark" or "light" (anything else -> "light")
 * - last: kept only if it is a known lesson id, else ""
 * - started / bookmarked / coding: filtered to known lesson ids
 * - answers: kept only for question indices 0–3, each
 *   { correct: boolean, attempts: safe integer >= 1 }; an invalid entry
 *   is dropped, never coerced, and a lesson whose entries are all
 *   invalid is still kept as `answers[id] = {}`
 * - drafts: strings of at most 16,000 chars, only for known lesson or
 *   project ids; an over-long draft is dropped, never truncated
 * - projects: filtered to the two known project ids
 * - completed (Phase A): filtered to known lesson ids; absent or
 *   non-array -> [] (lossless migration — existing v1 states have no
 *   such field and load with completed: [] and all old fields intact)
 * - positions (Phase B): kept only for known lesson ids and only when
 *   `section` is a non-empty string; `y` must be a finite number >= 0
 *   (else 0), `at` a finite number (else 0); absent or non-object -> {}
 *   (lossless migration — existing v1 states have no such field and load
 *   with positions: {} and all old fields intact). The explicit
 *   `positions:` entry in sanitizeState below is what makes this work:
 *   adding `positions: {}` to DEFAULT_STATE alone would NOT be enough,
 *   because sanitizeState builds its returned object field by field
 *   (the Phase A D-A1 lesson).
 * A parse failure (or a non-object payload) yields the defaults.
 * A storage read/write failure marks storage unavailable; the app shows
 * the banner "Browser storage is unavailable. Changes may be lost when
 * you leave." (see Layout).
 * Cross-tab sync (audit-2 item 6): a `storage` event for this key adopts
 * the other tab's newer state (last write wins — see
 * externalStateUpdate). First run with no stored state uses the OS
 * colour-scheme preference as the theme default (audit-2 item 4f); a
 * stored theme is never overridden.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AcademyState, LessonPosition, StoredAnswer } from "../data/types";
import { LESSON_MAP, PROJECTS, lessonsByModule } from "./catalog";

export const STORAGE_KEY = "py-math-academy.v1";

export const DRAFT_LIMIT = 16_000;

export const DEFAULT_STATE: AcademyState = {
  ui: "en",
  reading: "both",
  theme: "light",
  last: "",
  started: [],
  bookmarked: [],
  answers: {},
  drafts: {},
  coding: [],
  projects: [],
  completed: [],
  positions: {},
};

/**
 * Audit-2 item 4(f): the operating system's colour-scheme preference,
 * used ONLY as the initial default when no stored theme choice exists.
 * A stored theme is never overridden (see loadStoredState). Guarded for
 * non-browser environments (no window / no matchMedia -> "light").
 */
export function preferredTheme(): AcademyState["theme"] {
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    try {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch {
      return "light";
    }
  }
  return "light";
}

/** The state a learner with no stored preference starts from. */
export function defaultState(): AcademyState {
  return { ...DEFAULT_STATE, theme: preferredTheme() };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}

/**
 * Bundle-exact (`dx()`) answer sanitizer: an entry is KEPT only when its
 * question index is exactly "0"–"3", `correct` is a boolean and
 * `attempts` is a safe integer >= 1. Anything else is DROPPED, never
 * coerced. A lesson whose every entry is invalid is still kept as an
 * empty object (`answers[id] = {}`), exactly as `dx()` does (`d[f]={}`
 * is created before the entry loop).
 */
function sanitizeAnswers(value: unknown): AcademyState["answers"] {
  const answers: AcademyState["answers"] = {};
  if (typeof value !== "object" || value === null) return answers;
  for (const [lessonId, raw] of Object.entries(value)) {
    if (!LESSON_MAP.has(lessonId) || raw === null || typeof raw !== "object") continue;
    const perLesson: Record<string, StoredAnswer> = {};
    for (const [index, entry] of Object.entries(raw)) {
      if (
        !/^[0-3]$/.test(index) ||
        typeof entry !== "object" ||
        entry === null ||
        typeof (entry as Record<string, unknown>).correct !== "boolean" ||
        !Number.isSafeInteger((entry as Record<string, unknown>).attempts) ||
        ((entry as Record<string, unknown>).attempts as number) < 1
      ) {
        continue;
      }
      const e = entry as unknown as StoredAnswer;
      perLesson[index] = { correct: e.correct, attempts: e.attempts };
    }
    answers[lessonId] = perLesson;
  }
  return answers;
}

/**
 * Bundle-exact (`dx()`) draft sanitizer: a draft longer than 16,000 chars
 * is DROPPED, never truncated (`p.length<=16e3` is a keep-condition in
 * `dx()`).
 */
function sanitizeDrafts(value: unknown): Record<string, string> {
  const drafts: Record<string, string> = {};
  if (!isPlainObject(value)) return drafts;
  const knownIds = new Set<string>([
    ...LESSON_MAP.keys(),
    ...PROJECTS.map((project) => project.id),
  ]);
  for (const [id, text] of Object.entries(value)) {
    if (!knownIds.has(id) || typeof text !== "string") continue;
    if (text.length > DRAFT_LIMIT) continue;
    drafts[id] = text;
  }
  return drafts;
}

/**
 * Phase B position sanitizer (plan §2.3): an entry is KEPT only when its
 * lesson id is known and `section` is a non-empty string. `y` is kept
 * only when it is a finite number >= 0 (else 0); `at` only when it is a
 * finite number (else 0). Anything else is DROPPED, never coerced into a
 * different shape, and extra fields on an entry are stripped. Absent or
 * non-object `positions` yields {}.
 */
function sanitizePositions(value: unknown): AcademyState["positions"] {
  const positions: AcademyState["positions"] = {};
  if (!isPlainObject(value)) return positions;
  for (const [lessonId, raw] of Object.entries(value)) {
    if (!LESSON_MAP.has(lessonId) || !isPlainObject(raw)) continue;
    const section = raw.section;
    if (typeof section !== "string" || section === "") continue;
    const y = raw.y;
    const at = raw.at;
    const entry: LessonPosition = {
      section,
      y: typeof y === "number" && Number.isFinite(y) && y >= 0 ? y : 0,
      at: typeof at === "number" && Number.isFinite(at) ? at : 0,
    };
    positions[lessonId] = entry;
  }
  return positions;
}

/** Parse + sanitize a raw stored payload. Exported for testing. */
export function sanitizeState(raw: unknown): AcademyState {
  if (!isPlainObject(raw)) return { ...DEFAULT_STATE };
  const knownProjectIds = new Set(PROJECTS.map((project) => project.id));
  return {
    ui: raw.ui === "pa" ? "pa" : "en",
    reading: raw.reading === "en" ? "en" : "both",
    theme: raw.theme === "dark" ? "dark" : "light",
    last:
      typeof raw.last === "string" && LESSON_MAP.has(raw.last) ? raw.last : "",
    started: asStringArray(raw.started).filter((id) => LESSON_MAP.has(id)),
    bookmarked: asStringArray(raw.bookmarked).filter((id) => LESSON_MAP.has(id)),
    answers: sanitizeAnswers(raw.answers),
    drafts: sanitizeDrafts(raw.drafts),
    coding: asStringArray(raw.coding).filter((id) => LESSON_MAP.has(id)),
    projects: asStringArray(raw.projects).filter((id) => knownProjectIds.has(id)),
    completed: asStringArray(raw.completed).filter((id) => LESSON_MAP.has(id)),
    positions: sanitizePositions(raw.positions),
  };
}

export interface LoadedState {
  state: AcademyState;
  storageAvailable: boolean;
}

/**
 * P1-4 import guard: a parsed JSON value only counts as progress data
 * when it is a non-null object containing at least one recognised
 * top-level key. Without this, a valid-JSON-but-wrong file such as
 * `{"foo":1}` would silently "import" as the defaults via sanitizeState
 * and wipe the learner's progress while reporting success.
 */
export const PROGRESS_KEYS = [
  "ui",
  "reading",
  "theme",
  "last",
  "started",
  "bookmarked",
  "coding",
  "projects",
  "answers",
  "drafts",
  "completed",
  "positions",
] as const;

export function looksLikeProgressData(value: unknown): boolean {
  if (!isPlainObject(value)) return false;
  return PROGRESS_KEYS.some((key) => key in value);
}

/** Read the stored state (or defaults) and whether storage is usable. */
export function loadStoredState(): LoadedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    // No stored state at all: the OS colour-scheme preference is the
    // initial theme (audit-2 item 4f). Any stored payload keeps its own
    // theme — a stored preference is never overridden.
    if (raw === null) return { state: defaultState(), storageAvailable: true };
    return { state: sanitizeState(JSON.parse(raw)), storageAvailable: true };
  } catch {
    return { state: { ...DEFAULT_STATE }, storageAvailable: false };
  }
}

/**
 * Audit-2 item 6: translate a cross-tab `storage` event into the state
 * this tab should adopt, or null when nothing should change.
 *
 * Rule — storage is the source of truth, last write wins. Another tab
 * only ever writes through this same provider (sanitised state), so an
 * event for our key with a well-formed payload is that tab's newer
 * state; adopting it keeps this tab from overwriting it with stale data
 * on its next save. This tab's in-progress work is component-local
 * (form input, editor text) except for updates that are persisted
 * immediately, so adopting cannot discard unsaved work; a change made
 * here in the same tick as the other tab's write was already resolved
 * as last-write-wins in storage itself.
 * Ignored: other keys, corrupt JSON, JSON that is not progress data.
 * Storage cleared elsewhere (newValue null) adopts the no-preference
 * defaults, i.e. the OS theme default.
 */
export function externalStateUpdate(
  key: string | null,
  newValue: string | null,
): AcademyState | null {
  if (key !== STORAGE_KEY) return null;
  if (newValue === null) return defaultState();
  let parsed: unknown;
  try {
    parsed = JSON.parse(newValue);
  } catch {
    return null;
  }
  if (!looksLikeProgressData(parsed)) return null;
  return sanitizeState(parsed);
}

/**
 * Mastery: a lesson counts as mastered when its two assessment answers
 * (question indices 2 and 3) are both correct. Faithful to the bundle:
 * a lesson with fewer than 4 questions can never be "mastered", because
 * index 3 has no stored answer.
 */
export function masteryCount(state: AcademyState, lessonId: string): number {
  const answers = state.answers[lessonId];
  if (!answers) return 0;
  return (answers[2]?.correct ? 1 : 0) + (answers[3]?.correct ? 1 : 0);
}

export function isMastered(state: AcademyState, lessonId: string): boolean {
  return masteryCount(state, lessonId) === 2;
}

/**
 * Phase A status model (plan §3): completion and mastery are separate.
 * A lesson is "completed" when the learner manually marked it, OR when
 * it is mastered (a mastered lesson demonstrably counts as finished);
 * the two are still displayed differently — see lessonStatus.
 */
export type LessonStatus = "not-started" | "in-progress" | "completed" | "mastered";

/** True when manually completed OR mastered. */
export function isLessonCompleted(state: AcademyState, lessonId: string): boolean {
  return state.completed.includes(lessonId) || isMastered(state, lessonId);
}

/**
 * Display status: mastered wins over completed (a mastered lesson
 * shows the "Mastered" badge, not "Completed"); completed wins over
 * in-progress; started-but-neither is in-progress.
 */
export function lessonStatus(state: AcademyState, lessonId: string): LessonStatus {
  if (isMastered(state, lessonId)) return "mastered";
  if (state.completed.includes(lessonId)) return "completed";
  if (state.started.includes(lessonId)) return "in-progress";
  return "not-started";
}

/** Chapter (module) status — derived, never stored (plan §3). */
export type ChapterStatus = "not-started" | "in-progress" | "completed";

/**
 * Chapter counts for a module: total lessons; completed = lessons
 * completed-or-mastered (mastered counts as completed); mastered =
 * lessons mastered. A chapter is a module (plan §2).
 */
export function chapterCounts(
  state: AcademyState,
  moduleId: string,
): { total: number; completed: number; mastered: number } {
  const lessons = lessonsByModule(moduleId);
  let completed = 0;
  let mastered = 0;
  for (const lesson of lessons) {
    if (isMastered(state, lesson.id)) {
      mastered++;
      completed++;
    } else if (state.completed.includes(lesson.id)) {
      completed++;
    }
  }
  return { total: lessons.length, completed, mastered };
}

/** "completed" when every lesson is completed-or-mastered (and total > 0). */
export function chapterStatus(state: AcademyState, moduleId: string): ChapterStatus {
  const { total, completed } = chapterCounts(state, moduleId);
  if (completed === total && total > 0) return "completed";
  if (completed > 0) return "in-progress";
  return "not-started";
}

/**
 * Toggle the manual completed mark for a lesson. Returns a partial
 * patch ({ completed: [...] }) for the provider's update(); the state
 * itself is not mutated.
 */
export function toggleCompleted(
  state: AcademyState,
  lessonId: string,
): Partial<AcademyState> {
  return {
    completed: state.completed.includes(lessonId)
      ? state.completed.filter((id) => id !== lessonId)
      : [...state.completed, lessonId],
  };
}

/**
 * Phase B: record the learner's reading position for a lesson. Returns a
 * partial patch ({ positions: {...} }) for the provider's update(); the
 * state itself is not mutated. The caller supplies the values (section
 * id, scrollY, Date.now()); this helper does not read the DOM, so it
 * stays pure and testable in Node.
 */
export function recordPosition(
  state: AcademyState,
  lessonId: string,
  section: string,
  y: number,
  at: number,
): Partial<AcademyState> {
  return {
    positions: {
      ...state.positions,
      [lessonId]: { section, y, at },
    },
  };
}

/** Phase B: the saved reading position for a lesson, or undefined. */
export function positionFor(
  state: AcademyState,
  lessonId: string,
): LessonPosition | undefined {
  return state.positions[lessonId];
}

/**
 * Per-lesson reset (plan §3/§5): clears the manual completed mark, the
 * lesson's stored answers and its `started` entry, and clears `last`
 * when it points at this lesson — so the lesson returns to Not started.
 * Drafts are LEFT ALONE. Phase B: also deletes the lesson's saved
 * reading position (`positions[lessonId]`); other lessons' positions
 * are untouched. Un-marking "Completed" does NOT clear the position —
 * only reset does.
 */
export function resetLesson(state: AcademyState, lessonId: string): Partial<AcademyState> {
  const answers = { ...state.answers };
  delete answers[lessonId];
  const patch: Partial<AcademyState> = {
    completed: state.completed.filter((id) => id !== lessonId),
    answers,
    started: state.started.filter((id) => id !== lessonId),
    last: state.last === lessonId ? "" : state.last,
  };
  // Only include `positions` when this lesson actually has a saved
  // position to delete: the patch is a minimal diff, and a lesson with
  // no position needs no positions change (this also keeps the Phase A
  // resetLesson patch shape unchanged for lessons without a position).
  if (lessonId in state.positions) {
    const positions = { ...state.positions };
    delete positions[lessonId];
    patch.positions = positions;
  }
  return patch;
}

export interface AcademyContextValue {
  state: AcademyState;
  /** Merge a partial update into the state (saved on change). */
  update: (patch: Partial<AcademyState>) => void;
  storageAvailable: boolean;
  /** Bilingual label: returns the English text when ui is "en", else Punjabi. */
  label: (en: string, pa: string) => string;
  reset: () => void;
}

const AcademyContext = createContext<AcademyContextValue | null>(null);

export function AcademyProvider({ children }: { children: ReactNode }) {
  const [loaded] = useState<LoadedState>(loadStoredState);
  const [state, setState] = useState<AcademyState>(loaded.state);
  const [storageAvailable, setStorageAvailable] = useState(loaded.storageAvailable);

  // Save on change (skips the very first render only if unchanged — the
  // bundle saves on every state change including mount; writing the same
  // payload back is harmless).
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      setStorageAvailable(false);
    }
  }, [state]);

  // Cross-tab sync (audit-2 item 6): adopt another tab's newer state
  // (see externalStateUpdate for the rule). The JSON comparison skips
  // the no-op case where this tab already holds exactly what the other
  // tab wrote, so adopting never triggers a redundant save.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      const next = externalStateUpdate(event.key, event.newValue);
      if (!next) return;
      setState((prev) =>
        event.newValue !== null && JSON.stringify(prev) === event.newValue ? prev : next,
      );
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Keep <html lang> and the theme in sync with state.
  useEffect(() => {
    document.documentElement.lang = state.ui === "pa" ? "pa" : "en";
    document.documentElement.dataset.theme = state.theme;
  }, [state.ui, state.theme]);

  const update = useCallback((patch: Partial<AcademyState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);
  // Reset clears the stored preference, so the OS theme default applies
  // again (audit-2 item 4f) rather than forcing "light".
  const reset = useCallback(() => setState(defaultState()), []);

  const value = useMemo<AcademyContextValue>(
    () => ({
      state,
      update,
      storageAvailable,
      label: (en, pa) => (state.ui === "en" ? en : pa),
      reset,
    }),
    [state, storageAvailable, update, reset],
  );

  return <AcademyContext.Provider value={value}>{children}</AcademyContext.Provider>;
}

/** The `useAcademy` hook; throws "Academy provider missing" outside the provider. */
export function useAcademy(): AcademyContextValue {
  const value = useContext(AcademyContext);
  if (!value) throw new Error("Academy provider missing");
  return value;
}
