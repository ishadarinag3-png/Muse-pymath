/**
 * Pure maths core — every helper the labs, diagrams and lesson pages use,
 * ported faithfully from the v12 bundle (index chunk helpers zt/Zi/yd/rg/
 * O2/ny/Nx/j2/Ox/jx/ay/Dx/Mx/Q2/gg/yg/vg/_x/kx/Ux/Lx/Ta/iy/Hx/wg/W2/Bx
 * and Math-chunk helpers ga/Ar/di/Kt/fi/N1/zr/q0/le/Bt/E1/Xs/Ys/Ws/ti/
 * ri/gi/Y/ue/pa). No UI here; components import from this module.
 *
 * Clean names are used throughout; the bundle's one-letter names are noted
 * in the doc comment on each function so the port can be checked.
 */
import type { Fraction, WorkedStep } from "../data/types";

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

/** `zt` — in-range integer check. */
export function isInRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

/** `Zi` — greatest common divisor (Euclidean algorithm). */
export function gcd(a: number, b: number): number {
  let d = b;
  let c = Math.abs(a) % b;
  while (c !== 0) {
    [d, c] = [c, d % c];
  }
  return d;
}

/** `Mr` — clamp to an integer in [0, max]. */
function clampInt(value: number, max: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(max, Math.trunc(value))) : 0;
}

/** `Y` — render a minus sign as the Unicode minus used in the UI. */
export function formatMinus(value: number | string): string {
  return String(value).replace("-", "−");
}

/* ------------------------------------------------------------------ */
/* Add / subtract (counting)                                           */
/* ------------------------------------------------------------------ */

export const COUNT_LIMIT = 10;

/** `ga` — add/subtract two counts, each clamped to [0, 10]. */
export function addSubtract(
  operator: "add" | "subtract",
  a: number,
  b: number,
): { a: number; b: number; result: number } {
  const first = clampInt(a, COUNT_LIMIT);
  const second = clampInt(b, operator === "add" ? COUNT_LIMIT : first);
  return {
    a: first,
    b: second,
    result: operator === "add" ? first + second : first - second,
  };
}

/* ------------------------------------------------------------------ */
/* Answer checking                                                     */
/* ------------------------------------------------------------------ */

/** `ba` — NFKC-normalise and convert Gurmukhi digits to ASCII. */
export function normalizeGurmukhiDigits(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[੦-੯]/g, (char) => String(char.charCodeAt(0) - 2662));
}

/** BigInt gcd (for fraction/ratio reduction; the numeric `gcd` above uses `%` on numbers). */
function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x === 0n ? 1n : x;
}

/**
 * `Ar` — canonical form of a free-text answer: normalise, collapse
 * whitespace, canonicalise fractions (a/b via BigInt, REDUCED so 2/4 is
 * 1/2 — audit-2 item 4b) and ratios (a:b, likewise reduced), numbers via
 * Number -> String (leading-dot decimals such as .5 and strict thousands
 * separators such as 1,000 are accepted), anything else lower-cased.
 *
 * Deliberate limits (audit-2, 2026-12-02): commas are stripped ONLY in a
 * strict Western thousands pattern (1,000 / 1,000,000) — "2,3" is left
 * alone (a European decimal comma) and Indian grouping ("1,00,000") is
 * not accepted. A zero denominator is returned unreduced ("1/0").
 */
export function normalizeAnswer(value: string): string {
  const text = normalizeGurmukhiDigits(value)
    .replace(/−/g, "-")
    .trim()
    .replace(/\s+/g, " ");
  const fraction = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(text);
  if (fraction) {
    const n = BigInt(fraction[1]);
    const d = BigInt(fraction[2]);
    if (d === 0n) return `${n}/${d}`;
    const g = gcdBigInt(n, d);
    const sn = d < 0n ? -n : n;
    const sd = d < 0n ? -d : d;
    const rn = sn / g;
    const rd = sd / g;
    return rd === 1n ? String(rn) : `${rn}/${rd}`;
  }
  const ratio = /^(\d+)\s*[:∶]\s*(\d+)$/.exec(text);
  if (ratio) {
    const a = BigInt(ratio[1]);
    const b = BigInt(ratio[2]);
    if (b === 0n) return `${a}:${b}`;
    const g = gcdBigInt(a, b);
    return `${a / g}:${b / g}`;
  }
  let cleaned = text;
  if (/^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/.test(cleaned)) cleaned = cleaned.replace(/,/g, "");
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned) && Number.isFinite(Number(cleaned))
    ? String(Number(cleaned))
    : cleaned.toLowerCase();
}

/**
 * `di` — check a learner answer against the expected answer. When
 * `strict` is true (answerKind === "output") the comparison is a plain
 * trim compare; otherwise both sides are normalised first.
 */
export function checkAnswer(given: string, expected: string, strict = false): boolean {
  return strict ? given.trim() === expected : normalizeAnswer(given) === normalizeAnswer(expected);
}

/* ------------------------------------------------------------------ */
/* Fractions and decimals                                              */
/* ------------------------------------------------------------------ */

export const FRACTION_LIMITS = { maxDenominator: 12 } as const;

/** `yd` — reduce a fraction; returns the divisor and the reduced form. */
export function reduceFraction(
  numerator: number,
  denominator: number,
): { divisor: number; reduced: Fraction } {
  const divisor = gcd(numerator, denominator);
  return {
    divisor,
    reduced: { numerator: numerator / divisor, denominator: denominator / divisor },
  };
}

/**
 * `rg` — validate a fraction (0 <= numerator <= denominator <= 12) and
 * reduce it; null when out of range.
 */
export function validateFraction(
  numerator: number,
  denominator: number,
): (Fraction & { divisor: number; reduced: Fraction }) | null {
  if (
    !isInRange(denominator, 1, FRACTION_LIMITS.maxDenominator) ||
    !isInRange(numerator, 0, denominator)
  ) {
    return null;
  }
  return { numerator, denominator, ...reduceFraction(numerator, denominator) };
}

/** `Kt` — long-division of a fraction to a decimal string (max 6 digits). */
export function fractionToDecimal(
  numerator: number,
  denominator: number,
): { numerator: number; denominator: number; decimal: string; exact: boolean } | null {
  if (!isInRange(numerator, 0, DECIMAL_LIMIT ** 2) || !isInRange(denominator, 1, DECIMAL_LIMIT ** 2)) {
    return null;
  }
  const divisor = gcd(numerator, denominator);
  const a = numerator / divisor;
  const n = denominator / divisor;
  let rest = n;
  for (const p of [2, 5]) {
    while (rest % p === 0) rest /= p;
  }
  const exact = rest === 1;
  let remainder = a % n;
  let digits = "";
  while (remainder && (exact || digits.length < DECIMAL_PLACES)) {
    const p = remainder * 10;
    digits += Math.floor(p / n);
    remainder = p % n;
  }
  const whole = Math.floor(a / n);
  return {
    numerator: a,
    denominator: n,
    decimal: digits ? `${whole}.${digits}` : String(whole),
    exact,
  };
}

export const DECIMAL_LIMIT = 1000;
export const DECIMAL_PLACES = 6;

/** `fi` — bounds-checked fraction-to-decimal (inputs <= 1000). */
export function fractionToDecimalChecked(
  numerator: number,
  denominator: number,
): ReturnType<typeof fractionToDecimal> {
  if (!isInRange(numerator, 0, DECIMAL_LIMIT) || !isInRange(denominator, 1, DECIMAL_LIMIT)) {
    return null;
  }
  return fractionToDecimal(numerator, denominator);
}

/** `N1` — fraction-to-decimal of (numerator * scale) / denominator. */
export function scaledFractionToDecimal(
  numerator: number,
  denominator: number,
  scale: number,
): ReturnType<typeof fractionToDecimal> {
  if (
    !isInRange(numerator, 0, DECIMAL_LIMIT) ||
    !isInRange(denominator, 1, DECIMAL_LIMIT) ||
    !isInRange(scale, 1, DECIMAL_LIMIT)
  ) {
    return null;
  }
  return fractionToDecimal(numerator * scale, denominator);
}

const DECIMAL_SCALE_PLACES = 3;
const DECIMAL_SCALE = 10 ** DECIMAL_SCALE_PLACES;

/** `zr` — parse a decimal string (max 3 digits each side) to scaled units. */
export function parseDecimal(
  value: string,
): { units: number; places: number } | null {
  const text = normalizeGurmukhiDigits(value).trim();
  if (!/^(?:\d{1,3}(?:\.\d{1,3})?|\.\d{1,3})$/.test(text)) return null;
  const [whole = "", fraction = ""] = text.split(".");
  return {
    units: Number(whole) * DECIMAL_SCALE + Number(fraction.padEnd(DECIMAL_SCALE_PLACES, "0")),
    places: fraction.length,
  };
}

/** `q0` — format scaled integer units as a decimal string with `places`. */
export function formatDecimalUnits(value: number, places: number): string {
  const text = String(Math.abs(value)).padStart(places + 1, "0");
  const out = places === 0 ? text : `${text.slice(0, -places)}.${text.slice(-places)}`;
  return value < 0 ? "-" + out : out;
}

/** `le` — convert scaled units to the value at `places` decimal places. */
export function decimalUnitsToValue(units: number, places: number): number {
  return units / 10 ** (DECIMAL_SCALE_PLACES - places);
}

export interface DecimalCalculation {
  operator: "add" | "subtract" | "multiply" | "divide";
  left: string;
  right: string;
  result: string;
  integerLeft?: number;
  integerRight?: number;
  integerProduct?: number;
  productPlaces?: number;
  leftPlaces?: number;
  rightPlaces?: number;
  numerator?: number;
  denominator?: number;
  decimal?: string;
  exact?: boolean;
  places?: number;
}

/** `Bt` — decimal arithmetic on two decimal strings. */
export function calculateDecimals(
  operator: "add" | "subtract" | "multiply" | "divide",
  left: string,
  right: string,
): DecimalCalculation | null {
  const a = parseDecimal(left);
  const b = parseDecimal(right);
  if (!a || !b) return null;
  if (operator === "multiply") {
    const c = decimalUnitsToValue(a.units, a.places);
    const d = decimalUnitsToValue(b.units, b.places);
    const product = c * d;
    const places = a.places + b.places;
    return {
      operator,
      integerLeft: c,
      integerRight: d,
      integerProduct: product,
      productPlaces: places,
      leftPlaces: a.places,
      rightPlaces: b.places,
      left: formatDecimalUnits(c, a.places),
      right: formatDecimalUnits(d, b.places),
      result: formatDecimalUnits(product, places),
    };
  }
  const places = Math.max(a.places, b.places);
  const leftValue = decimalUnitsToValue(a.units, places);
  const rightValue = decimalUnitsToValue(b.units, places);
  if (operator === "divide") {
    const c = fractionToDecimal(leftValue, rightValue);
    return (
      c && {
        ...c,
        operator,
        places,
        integerLeft: leftValue,
        integerRight: rightValue,
        left: formatDecimalUnits(decimalUnitsToValue(a.units, a.places), a.places),
        right: formatDecimalUnits(decimalUnitsToValue(b.units, b.places), b.places),
        result: c.decimal,
      }
    );
  }
  return {
    operator,
    left: formatDecimalUnits(leftValue, places),
    right: formatDecimalUnits(rightValue, places),
    result: formatDecimalUnits(
      operator === "add" ? leftValue + rightValue : leftValue - rightValue,
      places,
    ),
  };
}

/** `E1` — add two decimal strings; returns the formatted addends and sum. */
export function addDecimals(
  left: string,
  right: string,
): { left: string; right: string; sum: string } | null {
  const result = calculateDecimals("add", left, right);
  return (
    result && { left: result.left, right: result.right, sum: result.result }
  );
}

/* ------------------------------------------------------------------ */
/* Linear equations                                                    */
/* ------------------------------------------------------------------ */

export const EQUATION_LIMITS = {
  maxCoefficient: 6,
  maxConstant: 10,
  maxTotal: 40,
} as const;

/**
 * `O2` — solve `coefficient * x + constant = total`. Returns the
 * remainder and the reduced solution fraction; null when out of range.
 */
export function solveLinearEquation(
  coefficient: number,
  constant: number,
  total: number,
): { remainder: number; solution: Fraction } | null {
  if (
    !isInRange(coefficient, 1, EQUATION_LIMITS.maxCoefficient) ||
    !isInRange(constant, 0, EQUATION_LIMITS.maxConstant) ||
    !isInRange(total, constant, EQUATION_LIMITS.maxTotal)
  ) {
    return null;
  }
  const remainder = total - constant;
  return { remainder, solution: reduceFraction(remainder, coefficient).reduced };
}

/** `ny` — format a fraction as LaTeX (whole number when denominator is 1). */
export function formatFractionTex({ numerator, denominator }: Fraction): string {
  return denominator === 1 ? String(numerator) : `\frac{${numerator}}{${denominator}}`;
}

/** `ue` — format a fraction as plain text (whole number when denominator is 1). */
export function formatFractionPlain({ numerator, denominator }: Fraction): string {
  return denominator === 1 ? formatMinus(numerator) : `${formatMinus(numerator)}/${denominator}`;
}

/** `Nx` — fraction arithmetic; returns the (possibly rescaled) operands and the reduced result. */
export function calculateFractions(
  operator: "add" | "subtract" | "multiply" | "divide",
  first: Fraction,
  second: Fraction,
): {
  left: Fraction;
  right: Fraction;
  raw: Fraction;
  divisor: number;
  reduced: Fraction;
} | null {
  if (
    !validateFraction(first.numerator, first.denominator) ||
    !validateFraction(second.numerator, second.denominator) ||
    (operator === "divide" && second.numerator === 0)
  ) {
    return null;
  }
  let left = first;
  let right = second;
  let rawNumerator: number;
  let rawDenominator: number;
  if (operator === "add" || operator === "subtract") {
    const common =
      (first.denominator * second.denominator) / gcd(first.denominator, second.denominator);
    left = {
      numerator: first.numerator * (common / first.denominator),
      denominator: common,
    };
    right = {
      numerator: second.numerator * (common / second.denominator),
      denominator: common,
    };
    rawNumerator =
      operator === "add" ? left.numerator + right.numerator : left.numerator - right.numerator;
    rawDenominator = common;
  } else {
    if (operator === "divide") {
      right = { numerator: second.denominator, denominator: second.numerator };
    }
    rawNumerator = left.numerator * right.numerator;
    rawDenominator = left.denominator * right.denominator;
  }
  return {
    left,
    right,
    raw: { numerator: rawNumerator, denominator: rawDenominator },
    ...reduceFraction(rawNumerator, rawDenominator),
  };
}

function workedStep(expression: string, en: string, pa: string): WorkedStep {
  return { expression, explanation: { en, pa } };
}

/**
 * `j2` — the 8 worked steps for solving `ax + b = c` (see
 * solveLinearEquation for the range rules). Returns [] when out of range.
 */
export function equationSteps(
  coefficient: number,
  constant: number,
  total: number,
): WorkedStep[] {
  const solved = solveLinearEquation(coefficient, constant, total);
  if (!solved) return [];
  const { remainder, solution } = solved;
  const solutionTex = formatFractionTex(solution);
  const divisor = coefficient / solution.denominator;
  const simplifyStep =
    solution.denominator > 1 && divisor > 1
      ? workedStep(
          String.raw`x=\frac{${remainder}\div${divisor}}{${coefficient}\div${divisor}}=${solutionTex}`,
          `The left side becomes x. Divide the numerator and denominator by ${divisor} to simplify the fraction without changing its value.`,
          `ਖੱਬਾ ਪਾਸਾ x ਬਣਦਾ ਹੈ। ਭਿੰਨ ਦਾ ਮੁੱਲ ਉਹੀ ਰੱਖ ਕੇ ਸਰਲ ਕਰਨ ਲਈ Numerator ਅਤੇ Denominator ਨੂੰ ${divisor} ਨਾਲ ਭਾਗ ਦਿਓ।`,
        )
      : workedStep(
          `x=${solutionTex}`,
          "The left side simplifies to x. Write the right side in its simplest exact form.",
          "ਖੱਬਾ ਪਾਸਾ ਸਰਲ ਹੋ ਕੇ x ਬਣਦਾ ਹੈ। ਸੱਜੇ ਪਾਸੇ ਦਾ ਮੁੱਲ ਉਸ ਦੇ ਸਭ ਤੋਂ ਸਰਲ ਸਹੀ ਰੂਪ ਵਿੱਚ ਲਿਖੋ।",
        );
  return [
    workedStep(
      `${coefficient}x+${constant}=${total}`,
      "Start with the equation. The two sides have the same value when x is the solution.",
      "ਸਮੀਕਰਨ ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ। ਜਦੋਂ x ਦਾ ਮੁੱਲ ਹੱਲ ਹੋਵੇ, ਤਾਂ ਦੋਹਾਂ ਪਾਸਿਆਂ ਦਾ ਮੁੱਲ ਇੱਕੋ ਹੁੰਦਾ ਹੈ।",
    ),
    workedStep(
      `${coefficient}x+${constant}-${constant}=${total}-${constant}`,
      `Subtract ${constant} from both sides. Subtracting the same amount preserves equality.`,
      `ਦੋਹਾਂ ਪਾਸਿਆਂ ਤੋਂ ${constant} ਘਟਾਓ। ਇੱਕੋ ਮਾਤਰਾ ਘਟਾਉਣ ਨਾਲ ਬਰਾਬਰੀ ਕਾਇਮ ਰਹਿੰਦੀ ਹੈ।`,
    ),
    workedStep(
      `${coefficient}x=${remainder}`,
      `The added and subtracted ${constant} cancel. Exactly ${remainder} remains on the right.`,
      `ਜੋੜੀ ਅਤੇ ਘਟਾਈ ਮਾਤਰਾ ${constant} ਰੱਦ ਹੋ ਜਾਂਦੀ ਹੈ। ਸੱਜੇ ਪਾਸੇ ${remainder} ਬਚਦਾ ਹੈ।`,
    ),
    workedStep(
      String.raw`\frac{${coefficient}x}{${coefficient}}=\frac{${remainder}}{${coefficient}}`,
      `Divide both sides by the nonzero coefficient ${coefficient}. This finds the amount for one x.`,
      `ਦੋਹਾਂ ਪਾਸਿਆਂ ਨੂੰ ਸਿਫ਼ਰ ਤੋਂ ਵੱਖਰੇ Coefficient ${coefficient} ਨਾਲ ਭਾਗ ਦਿਓ। ਇਸ ਨਾਲ ਇੱਕ x ਦਾ ਮੁੱਲ ਮਿਲਦਾ ਹੈ।`,
    ),
    simplifyStep,
    workedStep(
      String.raw`${coefficient}\left(${solutionTex}\right)+${constant}\overset{?}{=}${total}`,
      "To check the result, substitute it for x in the original equation.",
      "ਨਤੀਜੇ ਦੀ ਜਾਂਚ ਲਈ ਮੂਲ ਸਮੀਕਰਨ ਵਿੱਚ x ਦੀ ਥਾਂ ਇਹ ਮੁੱਲ ਰੱਖੋ।",
    ),
    workedStep(
      String.raw`${remainder}+${constant}\overset{?}{=}${total}`,
      "Multiply by the coefficient before adding the constant.",
      "Constant ਜੋੜਨ ਤੋਂ ਪਹਿਲਾਂ Coefficient ਨਾਲ ਗੁਣਾ ਕਰੋ।",
    ),
    workedStep(
      `${total}=${total}`,
      "The left side equals the original right side. The substitution verifies the solution.",
      "ਖੱਬੇ ਪਾਸੇ ਦਾ ਮੁੱਲ ਮੂਲ ਸੱਜੇ ਪਾਸੇ ਦੇ ਬਰਾਬਰ ਹੈ। ਮੁੱਲ ਰੱਖ ਕੇ ਹੱਲ ਦੀ ਜਾਂਚ ਹੋ ਗਈ।",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* Polynomials                                                         */
/* ------------------------------------------------------------------ */

export const POLYNOMIAL_LIMIT = 5;
export const POLYNOMIAL_DEFAULTS: [number, number, number][] = [
  [2, -1, 3],
  [-2, 4, -5],
];

/** `Ox` — add or subtract two quadratic polynomials (coefficient triples). */
export function combinePolynomials(
  first: [number, number, number],
  second: [number, number, number],
  operator: "add" | "subtract",
): [number, number, number] | null {
  if (![...first, ...second].every((v) => isInRange(v, -POLYNOMIAL_LIMIT, POLYNOMIAL_LIMIT))) {
    return null;
  }
  const sign = operator === "add" ? 1 : -1;
  return [
    first[0] + sign * second[0],
    first[1] + sign * second[1],
    first[2] + sign * second[2],
  ];
}

/** `jx` — evaluate a quadratic polynomial at x. */
export function evaluatePolynomial(
  [a, b, c]: [number, number, number],
  x: number,
): number | null {
  if (
    !isInRange(x, -POLYNOMIAL_LIMIT, POLYNOMIAL_LIMIT) ||
    ![a, b, c].every((v) => isInRange(v, -2 * POLYNOMIAL_LIMIT, 2 * POLYNOMIAL_LIMIT))
  ) {
    return null;
  }
  return a * x ** 2 + b * x + c;
}

function formatPolynomialTerms(
  coefficients: [number, number, number],
  terms: [string, string, string],
  plus: string,
  minus: string,
): string {
  return (
    coefficients.reduce((out, value, index) => {
      if (value === 0) return out;
      const term = terms[index];
      const magnitude = Math.abs(value);
      const shown = magnitude === 1 && term ? "" : String(magnitude);
      const sign = value < 0 ? (out ? minus : minus.trimStart()) : out ? plus : "";
      return out + sign + shown + term;
    }, "") || "0"
  );
}

/** `Dx` — format a quadratic as LaTeX (x^{2} terms). */
export function formatPolynomialTex(coefficients: [number, number, number]): string {
  return formatPolynomialTerms(coefficients, ["x^{2}", "x", ""], "+", "-");
}

/** `Mx` — format a quadratic as plain text (x² terms). */
export function formatPolynomialPlain(coefficients: [number, number, number]): string {
  return formatPolynomialTerms(coefficients, ["x²", "x", ""], " + ", " − ");
}

/* ------------------------------------------------------------------ */
/* Systems of linear equations                                         */
/* ------------------------------------------------------------------ */

export const SYSTEM_LIMITS = { coefficient: 5, total: 10 } as const;
export const SYSTEM_DEFAULTS: [number, number, number][] = [
  [1, 1, 5],
  [1, -1, 1],
];

/** `yg` — validate one system row: at least one coefficient nonzero, in range. */
export function isValidSystemRow([a, b, c]: [number, number, number]): boolean {
  const { coefficient, total } = SYSTEM_LIMITS;
  return (
    (a !== 0 || b !== 0) &&
    isInRange(a, -coefficient, coefficient) &&
    isInRange(b, -coefficient, coefficient) &&
    isInRange(c, -total, total)
  );
}

/** `vg` — signed fraction from a determinant ratio. */
export function solveSystemFraction(numerator: number, denominator: number): Fraction {
  const divisor = gcd(numerator, Math.abs(denominator));
  return {
    numerator: (Math.sign(denominator) * numerator) / divisor || 0,
    denominator: Math.abs(denominator) / divisor,
  };
}

export type SystemSolution =
  | { kind: "coincident" | "parallel" }
  | { kind: "unique"; x: Fraction; y: Fraction };

/** `_x` — solve a 2x2 linear system by Cramer's rule. */
export function solveSystem(
  first: [number, number, number],
  second: [number, number, number],
): SystemSolution | null {
  if (!isValidSystemRow(first) || !isValidSystemRow(second)) return null;
  const [a, b, c] = first;
  const [d, e, f] = second;
  const det = a * e - b * d;
  const detX = c * e - b * f;
  const detY = a * f - c * d;
  return det === 0
    ? { kind: detX === 0 && detY === 0 ? "coincident" : "parallel" }
    : {
        kind: "unique",
        x: solveSystemFraction(detX, det),
        y: solveSystemFraction(detY, det),
      };
}

/** `kx` — format one system row as "ax+by=c" (plain text). */
export function formatSystemEquation([a, b, c]: [number, number, number]): string {
  const xPart = a === 0 ? "" : a === 1 ? "x" : a === -1 ? "-x" : `${a}x`;
  const yPart = b === 0 ? "" : b === 1 ? "y" : b === -1 ? "-y" : `${b}y`;
  return `${xPart}${xPart && b > 0 ? "+" : ""}${yPart}=${c}`;
}

/* ------------------------------------------------------------------ */
/* Binomials and quadratics                                            */
/* ------------------------------------------------------------------ */

export const BINOMIAL_LIMIT = 10;
export const BINOMIAL_DEFAULTS: [number, number][] = [
  [2, -1],
  [1, 3],
];
export const FACTOR_DEFAULTS = [5, 6];
export const QUADRATIC_SQUARE_DEFAULTS: [number, number, number] = [1, -5, 6];
export const QUADRATIC_FORMULA_DEFAULTS: [number, number, number] = [1, 6, 5];

/** `Ux` — multiply two binomials; returns the 4 partial products and the result triple. */
export function multiplyBinomials(
  [a, b]: [number, number],
  [c, d]: [number, number],
): { cells: [number, number, number, number]; result: [number, number, number] } | null {
  if (![a, b, c, d].every((v) => isInRange(v, -BINOMIAL_LIMIT, BINOMIAL_LIMIT))) {
    return null;
  }
  const cells: [number, number, number, number] = [
    a * c || 0,
    a * d || 0,
    b * c || 0,
    b * d || 0,
  ];
  return { cells, result: [cells[0], cells[1] + cells[2], cells[3]] };
}

/** `Lx` — find a factor pair (d, c) with d <= c and d * c = product, d + c = sum. */
export function factorQuadraticPair(
  sum: number,
  product: number,
): [number, number] | null {
  if (![sum, product].every((v) => isInRange(v, -BINOMIAL_LIMIT, BINOMIAL_LIMIT))) {
    return null;
  }
  for (let d = -BINOMIAL_LIMIT; d <= BINOMIAL_LIMIT; d++) {
    const c = sum - d;
    if (c >= d && d * c === product) return [d, c];
  }
  return null;
}

/** `Ta` — reduce a signed fraction (sign kept on the numerator). */
export function reduceSignedFraction(numerator: number, denominator: number): Fraction {
  const divisor = gcd(numerator, Math.abs(denominator));
  return {
    numerator: numerator === 0 ? 0 : (numerator * Math.sign(denominator)) / divisor,
    denominator: Math.abs(denominator) / divisor,
  };
}

/** `iy` — validate a quadratic triple (leading coefficient nonzero, in range). */
export function isValidQuadratic([a, b, c]: [number, number, number]): boolean {
  return a !== 0 && [a, b, c].every((v) => isInRange(v, -BINOMIAL_LIMIT, BINOMIAL_LIMIT));
}

/** `Hx` — completing-the-square data for ax² + bx + c. */
export function completeSquare(
  coefficients: [number, number, number],
): {
  linear: Fraction;
  oppositeConstant: Fraction;
  shift: Fraction;
  added: Fraction;
  right: Fraction;
} | null {
  if (!isValidQuadratic(coefficients)) return null;
  const [a, b, c] = coefficients;
  const shift = reduceSignedFraction(b, 2 * a);
  return {
    linear: reduceSignedFraction(b, a),
    oppositeConstant: reduceSignedFraction(-c, a),
    shift,
    added: reduceSignedFraction(shift.numerator ** 2, shift.denominator ** 2),
    right: reduceSignedFraction(b ** 2 - 4 * a * c, 4 * a ** 2),
  };
}

export interface QuadraticRoot {
  tex: string;
  value: number;
}

/** `wg` — format a rational root as LaTeX plus its numeric value. */
export function formatRoot(numerator: number, denominator: number): QuadraticRoot {
  const reduced = reduceSignedFraction(numerator, denominator);
  return {
    tex:
      (reduced.numerator < 0 ? "-" : "") +
      formatFractionTex({ ...reduced, numerator: Math.abs(reduced.numerator) }),
    value: reduced.numerator / reduced.denominator,
  };
}

/**
 * `W2` — format an irrational quadratic root as a (possibly fractional)
 * radical expression in LaTeX.
 */
export function formatRadicalRoot(
  numerator: number,
  radicand: number,
  denominator: number,
  sign: number,
): string {
  let factor = Math.floor(Math.sqrt(radicand));
  while (radicand % factor ** 2 !== 0) factor--;
  const outside = radicand / factor ** 2;
  const divisor = gcd(numerator, gcd(factor, denominator));
  const num = numerator / divisor;
  const coef = factor / divisor;
  const den = denominator / divisor;
  const signText = sign < 0 ? "-" : num ? "+" : "";
  const term = (num || "") + signText + (coef === 1 ? "" : coef) + String.raw`\sqrt{${outside}}`;
  return den === 1 ? term : String.raw`\frac{${term}}{${den}}`;
}

/** `Bx` — solve a quadratic: discriminant, vertex and roots. */
export function solveQuadratic(
  coefficients: [number, number, number],
): {
  discriminant: number;
  vertex: { x: Fraction; y: Fraction };
  roots: QuadraticRoot[];
} | null {
  if (!isValidQuadratic(coefficients)) return null;
  const [a, b, c] = coefficients;
  const discriminant = b ** 2 - 4 * a * c;
  const vertex = {
    x: reduceSignedFraction(-b, 2 * a),
    y: reduceSignedFraction(-discriminant, 4 * a),
  };
  const v = -b * Math.sign(a);
  const denom = Math.abs(2 * a);
  const root = Math.sqrt(discriminant);
  const roots: QuadraticRoot[] =
    discriminant < 0
      ? []
      : discriminant === 0
        ? [formatRoot(v, denom)]
        : [-1, 1].map((sign) =>
            Number.isInteger(root)
              ? formatRoot(v + sign * root, denom)
              : {
                  tex: formatRadicalRoot(v, discriminant, denom, sign),
                  value: (v + sign * root) / denom,
                },
          );
  return { discriminant, vertex, roots };
}

/* ------------------------------------------------------------------ */
/* Signed numbers, powers, roots, inequalities, linear graphs          */
/* ------------------------------------------------------------------ */

export const SIGNED_LIMIT = 10;

/** `Xs` — signed-number movement on a number line. */
export function signedCalc(
  operator: "add" | "subtract",
  first: number,
  second: number,
): { movement: number; result: number } | null {
  if (!isInRange(first, -SIGNED_LIMIT, SIGNED_LIMIT) || !isInRange(second, -SIGNED_LIMIT, SIGNED_LIMIT)) {
    return null;
  }
  const movement = (operator === "add" ? second : -second) || 0;
  return { movement, result: first + movement || 0 };
}

export const POWER_LIMITS = { base: 6, exponent: 5 } as const;

/** `Ys` — integer power (base <= 6, exponent 0..5); null for 0^0 or out of range. */
export function powerValue(base: number, exponent: number): number | null {
  if (
    !isInRange(base, -POWER_LIMITS.base, POWER_LIMITS.base) ||
    !isInRange(exponent, 0, POWER_LIMITS.exponent) ||
    (base === 0 && exponent === 0)
  ) {
    return null;
  }
  return base ** exponent || 0;
}

export const ROOT_LIMIT = 144;
export const ROOT_DECIMAL_PLACES = 4;

/** `Ws` — square-root info: bracketing integers, decimal estimate, exactness. */
export function rootInfo(
  value: number,
): { lower: number; upper: number; decimal: string; exact: boolean } | null {
  if (!isInRange(value, 0, ROOT_LIMIT)) return null;
  const lower = Math.floor(Math.sqrt(value));
  const exact = lower ** 2 === value;
  const decimal = exact
    ? String(lower)
    : formatDecimalUnits(
        Math.floor(Math.sqrt(value * 10 ** (ROOT_DECIMAL_PLACES * 2))),
        ROOT_DECIMAL_PLACES,
      );
  return { lower, upper: exact ? lower : lower + 1, decimal, exact };
}

export const INEQUALITY_LIMITS = { coefficient: 5, constant: 10 } as const;
export const INEQUALITY_OPERATORS = ["<", "<=", ">", ">="] as const;
export type InequalityOperator = (typeof INEQUALITY_OPERATORS)[number];
export const INEQUALITY_TEX: Record<InequalityOperator, string> = {
  "<": "<",
  "<=": String.raw`\le `,
  ">": ">",
  ">=": String.raw`\ge `,
};
export const REVERSE_INEQUALITY: Record<InequalityOperator, InequalityOperator> = {
  "<": ">",
  "<=": ">=",
  ">": "<",
  ">=": "<=",
};

/** `ei` — compare two numbers by an inequality operator. */
export function compareByOperator(
  operator: InequalityOperator,
  left: number,
  right: number,
): boolean {
  switch (operator) {
    case "<":
      return left < right;
    case "<=":
      return left <= right;
    case ">":
      return left > right;
    case ">=":
      return left >= right;
  }
}

/**
 * `ti` — solve `coefficient * x + offset <relation> total` for x.
 * Returns the reduced bound fraction, the (possibly flipped) relation,
 * whether the bound is inclusive, and the number-line direction.
 */
export function solveInequality(
  coefficient: number,
  offset: number,
  relation: InequalityOperator,
  total: number,
): {
  numerator: number;
  denominator: number;
  relation: InequalityOperator;
  inclusive: boolean;
  direction: "left" | "right";
} | null {
  const { coefficient: maxCoefficient, constant: maxConstant } = INEQUALITY_LIMITS;
  if (
    coefficient === 0 ||
    !isInRange(coefficient, -maxCoefficient, maxCoefficient) ||
    !isInRange(offset, -maxConstant, maxConstant) ||
    !isInRange(total, -maxConstant, maxConstant)
  ) {
    return null;
  }
  const absCoefficient = Math.abs(coefficient);
  const numerator = (total - offset) * Math.sign(coefficient) || 0;
  const divisor = gcd(numerator, absCoefficient);
  const solvedRelation = coefficient < 0 ? REVERSE_INEQUALITY[relation] : relation;
  return {
    numerator: numerator / divisor,
    denominator: absCoefficient / divisor,
    relation: solvedRelation,
    inclusive: compareByOperator(solvedRelation, 0, 0),
    direction: solvedRelation.startsWith("<") ? "left" : "right",
  };
}

export const LINEAR_BOUND = 5;

/** `ri` — evaluate y = slope*x + intercept and the next point; radius for the graph. */
export function linearGraphPoint(
  slope: number,
  intercept: number,
  x: number,
): { y: number; nextY: number; radius: number } | null {
  if (![slope, intercept, x].every((v) => isInRange(v, -LINEAR_BOUND, LINEAR_BOUND))) {
    return null;
  }
  const y = slope * x + intercept;
  const nextY = y + slope;
  const extent = Math.max(Math.abs(x), Math.abs(x + 1), Math.abs(y), Math.abs(nextY), Math.abs(intercept));
  return { y, nextY, radius: Math.max(5, Math.ceil(extent / 5) * 5) };
}

/** `gi` — format a linear term "ax+b" as plain text. */
export function formatLinearTerm(a: number, b: number): string {
  if (a === 0) return String(b);
  const term = a === 1 ? "x" : a === -1 ? "-x" : `${a}x`;
  return b > 0 ? `${term}+${b}` : b < 0 ? `${term}${b}` : term;
}

/** `pa` — tick values from `from` to `to` in steps of `step`. */
export function tickRange(from: number, to: number, step: number): number[] {
  return Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
}

/* ------------------------------------------------------------------ */
/* Rates, percentages, ratios, exponentials and logarithms             */
/* (MathLab chunk helpers `fi`/`N1`/`xt`/`ft`/`dt`/`ut`.)              */
/* ------------------------------------------------------------------ */

/** `ee` — rates inputs are whole numbers from 0 to 1000. */
export const RATES_LIMIT = 1000;

/** `fi` — unit rate as a fraction model (inputs <= 1000). */
export const divideAsFraction = fractionToDecimalChecked;

/** `N1` — proportion as a fraction model of (quantity * target) / units. */
export const scaleProportion = scaledFractionToDecimal;

/** `ue` — percentage limits: rate 0–100, whole amount 0–1000. */
export const PERCENTAGE_LIMITS = { maxRate: 100, maxWhole: 1000 } as const;

/**
 * `xt` — percentage of a whole as a trimmed decimal string, or null when
 * out of range. Computed as (rate * whole) with 2 decimal places, then
 * trailing zeros (and a trailing point) stripped.
 */
export function percentageAmount(rate: number, whole: number): string | null {
  if (
    !isInRange(rate, 0, PERCENTAGE_LIMITS.maxRate) ||
    !isInRange(whole, 0, PERCENTAGE_LIMITS.maxWhole)
  ) {
    return null;
  }
  return formatDecimalUnits(rate * whole, 2).replace(/\.?0+$/, "");
}

/** `X` — ratio limits: each term 1–20, scale factor 1–5. */
export const RATIO_LIMITS = { maxTerm: 20, maxMultiplier: 5 } as const;

export interface RatioModel {
  firstReduced: number;
  secondReduced: number;
  firstScaled: number;
  secondScaled: number;
  divisor: number;
}

/**
 * `ft` — reduce a ratio by its gcd and scale the ORIGINAL terms by the
 * multiplier (not the reduced terms); null when out of range.
 */
export function ratioModel(
  first: number,
  second: number,
  scale: number,
): RatioModel | null {
  if (
    !isInRange(first, 1, RATIO_LIMITS.maxTerm) ||
    !isInRange(second, 1, RATIO_LIMITS.maxTerm) ||
    !isInRange(scale, 1, RATIO_LIMITS.maxMultiplier)
  ) {
    return null;
  }
  const divisor = gcd(first, second);
  return {
    firstReduced: first / divisor,
    secondReduced: second / divisor,
    firstScaled: first * scale,
    secondScaled: second * scale,
    divisor,
  };
}

/** `de` — bases offered by the exponential/log tool. */
export const EXP_LOG_BASES = [2, 3, 4, 0.5] as const;

/** `Z` — exponent range −4 to 4. */
export const EXP_LOG_EXPONENT_LIMIT = 4;

/** `ee` — logarithm inputs are accepted from 0.00390625 to 256. */
export const EXP_LOG_RANGE = { minimum: 0.00390625, maximum: 256 } as const;

export type FractionModel = NonNullable<ReturnType<typeof fractionToDecimal>>;

/**
 * `dt` — base^exponent as a fraction {numerator, denominator}; null for an
 * unknown base or an exponent outside −4..4. Base 1/2 flips the exponent's
 * sign (reciprocals).
 */
export function exponentialValue(
  base: number,
  exponent: number,
): Fraction | null {
  if (
    !(EXP_LOG_BASES as readonly number[]).includes(base) ||
    !isInRange(exponent, -EXP_LOG_EXPONENT_LIMIT, EXP_LOG_EXPONENT_LIMIT)
  ) {
    return null;
  }
  const signed = base === 0.5 ? -exponent : exponent;
  const magnitude = (base === 0.5 ? 2 : base) ** Math.abs(signed);
  return signed < 0
    ? { numerator: 1, denominator: magnitude }
    : { numerator: magnitude, denominator: 1 };
}

/**
 * `ut` — log_base(value): {exponent, exact}; null for an unknown base or a
 * value outside 0.00390625..256. Exact only when base^rounded == value
 * (and, for base 3, the rounded exponent is not negative).
 */
export function logarithmValue(
  base: number,
  value: number,
): { exponent: number; exact: boolean } | null {
  if (
    !(EXP_LOG_BASES as readonly number[]).includes(base) ||
    !Number.isFinite(value) ||
    value < EXP_LOG_RANGE.minimum ||
    value > EXP_LOG_RANGE.maximum
  ) {
    return null;
  }
  const raw = Math.log(value) / Math.log(base);
  const rounded = Math.round(raw) || 0;
  const exact = (base !== 3 || rounded >= 0) && base ** rounded === value;
  return exact ? { exponent: rounded, exact } : { exponent: raw, exact };
}
