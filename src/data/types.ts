/**
 * Data types for PyMath Academy, inferred from the live v12 bundle's real
 * fields (see pymath-master/work-w1/architecture.md §5 and
 * pymath-v9/format-model-V5M05.js for the lesson object shape).
 *
 * This is the one file in src/data/ owned by the app-shell worker; the
 * lesson/module/project data files themselves (lessons-*.ts, modules.ts,
 * projects.ts) are owned by Worker 1 and import from here.
 */

export type UiLang = "en" | "pa";
export type ReadingMode = "both" | "en";
export type Theme = "light" | "dark";
export type CourseId = "math" | "python" | "ml";
export type Difficulty = "beginner" | "intermediate";

/** A bilingual text pair, built in the bundle by the `i(en, pa)` helper. */
export interface BilingualText {
  en: string;
  pa: string;
}

export function bilingual(en: string, pa: string): BilingualText {
  return { en, pa };
}

export interface Term {
  term: string;
  meaning: BilingualText;
}

export interface WorkedStep {
  expression: string;
  explanation: BilingualText;
}

export type QuestionKind = "guided" | "independent" | "assessment";

export interface Question {
  kind: QuestionKind;
  prompt: BilingualText;
  /** Expected answer as a plain string (free-text; no options field exists). */
  answer: string;
  hint: BilingualText;
  solution: BilingualText;
  /**
   * When "output", the answer is compared strictly (trim only); otherwise
   * the answer is normalised (trim, lower-case, canonical numbers/ratios).
   */
  answerKind?: string;
}

export interface Reference {
  title: string;
  url: string;
  /**
   * Edition string, e.g. "2e". Optional: `python-push-notifications` is
   * the only one of the 160 lessons whose reference has no edition.
   */
  edition?: string;
}

/** A fraction as { numerator, denominator }. */
export interface Fraction {
  numerator: number;
  denominator: number;
}

/**
 * Lesson diagram, rendered by the Diagram component. One entry per `kind`
 * in the bundle's diagram renderer (`bi` in Math-CR51nsIG.js). Fields that
 * only some kinds carry are optional here and required by the renderer for
 * their kind.
 */
export type Diagram =
  | { kind: "add" | "subtract"; a: number; b: number }
  | { kind: "count"; amount: number }
  | {
      kind: "groups";
      groups: number;
      size: number;
      direction?: "divide" | "multiply";
    }
  | { kind: "flow"; nodes: BilingualText[] }
  | { kind: "fraction"; numerator: number; denominator: number }
  | {
      kind: "fraction-operation";
      operator: "add" | "subtract" | "multiply" | "divide";
      first: Fraction;
      second: Fraction;
    }
  | { kind: "decimal-addition"; first: string; second: string }
  | { kind: "decimal-product"; first: string; second: string }
  | { kind: "decimal-quotient"; first: string; second: string }
  | {
      kind: "rate";
      mode: "unit" | "proportion";
      quantity: number;
      units: number;
      target: number;
    }
  | { kind: "percentage"; rate: number }
  | { kind: "ratio"; first: number; second: number }
  | {
      kind: "signed";
      operation: "add" | "subtract";
      first: number;
      second: number;
    }
  | { kind: "power"; base: number; exponent: number }
  | { kind: "root"; radicand: number }
  | {
      kind: "inequality";
      coefficient: number;
      offset: number;
      relation: "<" | "<=" | ">" | ">=";
      total: number;
    }
  | { kind: "linear-graph"; slope: number; intercept: number; x: number }
  | {
      kind: "system";
      first: [number, number, number];
      second: [number, number, number];
    }
  | {
      kind: "polynomial";
      first: [number, number, number];
      second: [number, number, number];
      operation: "add" | "subtract";
    }
  | {
      kind: "binomial-product";
      first: [number, number];
      second: [number, number];
      mode: "multiply" | "factor";
    }
  | { kind: "quadratic"; coefficients: [number, number, number]; method?: string }
  | {
      kind: "inverse-function";
      base: number;
      mode: "exponential" | "logarithm";
      exponent: number;
      positive: number;
    }
  | {
      kind: "balance";
      coefficient: number;
      constant: number;
      total: number;
    }
  | { kind: "types"; entries: [string, string][] }
  | {
      kind: "binding";
      name: string;
      /** Numeric in the data (`python-variables`: before 10, after 11). */
      before: string | number;
      after: string | number;
    }
  | { kind: "svg"; svg: string; alt?: string };

export interface Lesson {
  id: string;
  course: CourseId;
  module: string;
  difficulty: Difficulty;
  /** Build version that introduced the lesson (e.g. 12). */
  version: number;
  /** "pending" on every lesson sampled in the v12 bundle. */
  reviewer: string;
  minutes: number;
  title: BilingualText;
  /** Used on course/home lists; NOT rendered on the lesson page. */
  description: BilingualText;
  /** Prerequisite lesson ids. */
  requires: string[];
  objectives: BilingualText[];
  intro: BilingualText;
  analogy: BilingualText;
  theory: BilingualText;
  terms: Term[];
  diagram: Diagram;
  /** Inline SVG string; present on 92 of 160 lessons. */
  visual?: string;
  /** KaTeX display equation; present on ~31 of 160 lessons. */
  equation?: string;
  /**
   * Plain-words opening explanation, present on 23 Python lessons.
   * Never rendered in the v12 bundle (audit-2 item 7); rendered by
   * LessonPage.tsx directly under the lesson title since the audit-2 fix.
   * (The "24" in the old comment was wrong — the count is 23.)
   */
  simpleExplanation?: BilingualText;
  furtherReading?: Reference[];
  steps: WorkedStep[];
  /**
   * Python starter code. Present on all 160 lessons in v12 (including
   * `python-text-files`); the optionality here is defensive only — the
   * lesson page and lab treat a missing value as "".
   */
  code?: string;
  /** Expected output of `code`. Absent when `code` is absent. */
  output?: string;
  codeNotes: BilingualText[];
  mistake: BilingualText;
  /** Exactly 4 per lesson in the v12 bundle (indices 0–3). */
  questions: Question[];
  connection: BilingualText;
  summary: BilingualText;
  reference: Reference;
}

export interface Module {
  id: string;
  course: CourseId;
  title: BilingualText;
}

export interface Project {
  id: string;
  title: BilingualText;
  description: BilingualText;
  requires: string[];
  sample: string;
  output: string;
  requirements: BilingualText[];
  guidance: BilingualText[];
  code: string;
  solution: string;
  walkthrough: BilingualText[];
  cases: BilingualText[];
  /** Python source of the project test harness, run by the Pyodide worker. */
  checks: string;
}

/** Per-question stored answer: correctness is sticky, attempts accumulate. */
export interface StoredAnswer {
  correct: boolean;
  attempts: number;
}

/**
 * Saved reading position for one lesson (Phase B): the stable section id
 * where the learner stopped, the absolute scroll offset (`window.scrollY`)
 * at save time, and the last-activity timestamp (`Date.now()`).
 */
export interface LessonPosition {
  section: string;
  y: number;
  at: number;
}

/**
 * Whole learner state, persisted as one JSON object under
 * STORAGE_KEY in localStorage (see src/lib/progress.ts).
 */
export interface AcademyState {
  ui: UiLang;
  reading: ReadingMode;
  theme: Theme;
  /** Last-opened lesson id, or "" for a new learner. */
  last: string;
  started: string[];
  bookmarked: string[];
  answers: Record<string, Record<string, StoredAnswer>>;
  /** Code drafts, lesson/project id -> code (max 16,000 chars each). */
  drafts: Record<string, string>;
  /** Lesson ids whose code output matched (Check output passed). */
  coding: string[];
  /** Completed project ids (max 2 known ids). */
  projects: string[];
  /** Lesson ids the learner manually marked as completed (Phase A). */
  completed: string[];
  /**
   * Saved reading position per lesson id (Phase B): { section, y, at }.
   * Absent in pre-Phase-B stored states — sanitizeState migrates those
   * to {} (lossless migration, same as Phase A's `completed`).
   */
  positions: Record<string, LessonPosition>;
}
