/**
 * Math Laboratory (`qt` in the bundle's MathLab chunk): 19 tools behind
 * a segmented button row + a <select> picker, driven by `?operation=` and
 * `?operator=` search params. "Reset values" re-keys the active tool
 * (remounting it with fresh defaults).
 *
 * All tools share the number-field component `g` (string-valued inputs,
 * parsed with `f`), the local isInRange `v`, and the maths core in
 * src/lib/math.ts. The Graph Lab (`graphing`) uses the isolated parser in
 * src/lib/graphParser.ts.
 */
import { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  ChartLine,
  Divide,
  Grid2x2,
  Minus,
  MoveHorizontal,
  MoveRight,
  Percent,
  Plus,
  RotateCcw,
  Scale,
  Split,
  Superscript,
  Table2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useLabel } from "../lib/label";
import {
  parseGraphFunction,
  GRAPH_ERROR_MESSAGES,
  type GraphErrorCode,
} from "../lib/graphParser";
import {
  BINOMIAL_DEFAULTS,
  BINOMIAL_LIMIT,
  COUNT_LIMIT,
  DECIMAL_LIMIT,
  EQUATION_LIMITS,
  EXP_LOG_BASES,
  EXP_LOG_EXPONENT_LIMIT,
  EXP_LOG_RANGE,
  FACTOR_DEFAULTS,
  FRACTION_LIMITS,
  INEQUALITY_LIMITS,
  INEQUALITY_OPERATORS,
  INEQUALITY_TEX,
  LINEAR_BOUND,
  PERCENTAGE_LIMITS,
  POLYNOMIAL_DEFAULTS,
  POLYNOMIAL_LIMIT,
  POWER_LIMITS,
  QUADRATIC_FORMULA_DEFAULTS,
  QUADRATIC_SQUARE_DEFAULTS,
  RATES_LIMIT,
  RATIO_LIMITS,
  ROOT_LIMIT,
  SIGNED_LIMIT,
  SYSTEM_DEFAULTS,
  SYSTEM_LIMITS,
  addSubtract,
  calculateDecimals,
  calculateFractions,
  combinePolynomials,
  completeSquare,
  equationSteps,
  evaluatePolynomial,
  exponentialValue,
  factorQuadraticPair,
  formatDecimalUnits,
  formatFractionPlain,
  formatFractionTex,
  formatLinearTerm,
  formatMinus,
  formatPolynomialPlain,
  formatPolynomialTex,
  formatSystemEquation,
  fractionToDecimal,
  fractionToDecimalChecked,
  gcd,
  isInRange,
  linearGraphPoint,
  logarithmValue,
  multiplyBinomials,
  parseDecimal,
  percentageAmount,
  powerValue,
  ratioModel,
  rootInfo,
  scaledFractionToDecimal,
  signedCalc,
  solveInequality,
  solveLinearEquation,
  solveQuadratic,
  solveSystem,
  validateFraction,
  type SystemSolution,
} from "../lib/math";
import { type Fraction, type WorkedStep } from "../data/types";
import { Equation } from "./math/Equation";
import { WorkedSteps } from "./math/WorkedSteps";
import {
  Balance,
  BinomialGrid,
  CounterVisual,
  DecimalChart,
  DecimalProduct,
  DecimalQuotient,
  ExpLogGraph,
  FractionBar,
  FractionCalc,
  InequalityDiagram,
  LinearGraph,
  NumberLine,
  PercentageGrid,
  PolynomialTable,
  PowerDiagram,
  QuadraticGraph,
  RateTable,
  RatioStrip,
  RootDiagram,
  SignedNumberLine,
  SystemGraph,
  TruncationNote,
  decimalOrFraction,
} from "./math/Diagram";
import { PageHeader } from "./PageHeader";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

/** `f` — parse a text input: empty -> NaN, otherwise Number(value). */
function parseInput(value: string): number {
  return value.trim() ? Number(value) : NaN;
}

/** `g` — labelled number field (string-valued; parsed by the tool). */
function NumberField({
  label,
  value,
  min,
  max,
  invalid,
  setValue,
  step = 1,
}: {
  label: string;
  value: string;
  min?: number;
  max?: number;
  invalid?: boolean;
  setValue: (value: string) => void;
  step?: number | "any";
}) {
  return (
    <label className="field">
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-invalid={invalid}
        onChange={(event) => setValue(event.currentTarget.value)}
      />
    </label>
  );
}

interface OperatorOption {
  id: string;
  en: string;
  pa: string;
  symbol: string;
}

/** `U` / `H` — the four arithmetic operators with their symbols. */
const OPERATORS: OperatorOption[] = [
  { id: "add", en: "Add", pa: "ਜੋੜੋ", symbol: "+" },
  { id: "subtract", en: "Subtract", pa: "ਘਟਾਓ", symbol: "-" },
  { id: "multiply", en: "Multiply", pa: "ਗੁਣਾ ਕਰੋ", symbol: String.raw`\times` },
  { id: "divide", en: "Divide", pa: "ਭਾਗ ਦਿਓ", symbol: String.raw`\div` },
];

function operatorSymbol(id: string): string {
  return OPERATORS.find((option) => option.id === id)?.symbol ?? "";
}

function workedStep(expression: string, en: string, pa: string): WorkedStep {
  return { expression, explanation: { en, pa } };
}

const FRACTION_DEFAULTS = { numerator: "2", denominator: "4" };
const EQUATION_DEFAULTS = { coefficient: "3", constant: "5", total: "20" };

/* ------------------------------------------------------------------ */
/* Fraction bars (`Ga`)                                                */
/* ------------------------------------------------------------------ */

function FractionBars() {
  const label = useLabel();
  const [numeratorText, setNumeratorText] = useState(FRACTION_DEFAULTS.numerator);
  const [denominatorText, setDenominatorText] = useState(FRACTION_DEFAULTS.denominator);
  const numerator = parseInput(numeratorText);
  const denominator = parseInput(denominatorText);
  const { maxDenominator } = FRACTION_LIMITS;
  const denominatorValid = isInRange(denominator, 1, maxDenominator);
  const maxNumerator = denominatorValid ? denominator : maxDenominator;
  const numeratorValid = isInRange(numerator, 0, maxNumerator);
  const model = validateFraction(numerator, denominator);
  const message = !denominatorValid
    ? label(
        `Denominator must be a whole number from 1 to ${maxDenominator}.`,
        `Denominator 1 ਤੋਂ ${maxDenominator} ਤੱਕ ਦੀ ਪੂਰਨ ਸੰਖਿਆ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ।`,
      )
    : numeratorValid
      ? ""
      : label(
          `Numerator must be a whole number from 0 to ${denominator}.`,
          `Numerator 0 ਤੋਂ ${denominator} ਤੱਕ ਦੀ ਪੂਰਨ ਸੰਖਿਆ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ।`,
        );
  return (
    <>
      <h2 className="lab-module-title">{label("Fraction bars", "ਭਿੰਨਾਂ ਦੀਆਂ ਪੱਟੀਆਂ")}</h2>
      <p className="muted">
        {label(
          "Divide one whole into equal parts, then choose how many to shade.",
          "ਇੱਕ ਪੂਰੀ ਵਸਤੂ ਦੇ ਬਰਾਬਰ ਹਿੱਸੇ ਕਰੋ, ਫਿਰ ਰੰਗਣ ਲਈ ਹਿੱਸਿਆਂ ਦੀ ਗਿਣਤੀ ਚੁਣੋ।",
        )}
      </p>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Numerator", "Numerator · ਉੱਪਰਲੀ ਸੰਖਿਆ")}
          value={numeratorText}
          min={0}
          max={maxNumerator}
          invalid={!numeratorValid}
          setValue={setNumeratorText}
        />
        <NumberField
          label={label("Denominator", "Denominator · ਹੇਠਲੀ ਸੰਖਿਆ")}
          value={denominatorText}
          min={1}
          max={maxDenominator}
          invalid={!denominatorValid}
          setValue={setDenominatorText}
        />
        {model && (
          <div className="lab-result">
            <span>{label("Lowest terms", "ਸਰਲ ਰੂਪ")}</span>
            <output data-testid="reduced-fraction" aria-live="polite">
              {model.reduced.numerator}/{model.reduced.denominator}
            </output>
          </div>
        )}
      </div>
      <p role="status" className={message ? "algebra-validation" : "sr-only"}>
        {message}
      </p>
      {model && (
        <figure className="diagram-panel fraction-panel">
          <div className="fraction-row">
            <span>
              {numerator}/{denominator}
            </span>
            <FractionBar numerator={numerator} denominator={denominator} />
          </div>
          {model.divisor > 1 && (
            <div className="fraction-row">
              <span>
                {model.reduced.numerator}/{model.reduced.denominator}
              </span>
              <FractionBar {...model.reduced} />
            </div>
          )}
          <figcaption>
            {model.divisor === 1
              ? label(
                  "The numerator and denominator share no divisor greater than 1.",
                  "Numerator ਅਤੇ Denominator ਦਾ 1 ਤੋਂ ਵੱਡਾ ਕੋਈ ਸਾਂਝਾ ਭਾਜਕ ਨਹੀਂ ਹੈ।",
                )
              : label(
                  `Divide both numbers by ${model.divisor}. The shaded length stays the same.`,
                  `ਦੋਹਾਂ ਸੰਖਿਆਵਾਂ ਨੂੰ ${model.divisor} ਨਾਲ ਭਾਗ ਦਿਓ। ਰੰਗੀ ਲੰਬਾਈ ਉਹੀ ਰਹਿੰਦੀ ਹੈ।`,
                )}
          </figcaption>
        </figure>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Equation balance (`Qa`)                                             */
/* ------------------------------------------------------------------ */

function EquationBalance() {
  const label = useLabel();
  const [coefficientText, setCoefficientText] = useState(EQUATION_DEFAULTS.coefficient);
  const [constantText, setConstantText] = useState(EQUATION_DEFAULTS.constant);
  const [totalText, setTotalText] = useState(EQUATION_DEFAULTS.total);
  const coefficient = parseInput(coefficientText);
  const constant = parseInput(constantText);
  const total = parseInput(totalText);
  const { maxCoefficient, maxConstant, maxTotal } = EQUATION_LIMITS;
  const coefficientValid = isInRange(coefficient, 1, maxCoefficient);
  const constantValid = isInRange(constant, 0, maxConstant);
  const minTotal = constantValid ? constant : 0;
  const totalValid = isInRange(total, minTotal, maxTotal);
  const solved = solveLinearEquation(coefficient, constant, total);
  const message = coefficientValid
    ? constantValid
      ? totalValid
        ? ""
        : label(
            `The total must be a whole number from ${minTotal} to ${maxTotal}.`,
            `ਕੁੱਲ ${minTotal} ਤੋਂ ${maxTotal} ਤੱਕ ਦੀ ਪੂਰਨ ਸੰਖਿਆ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ।`,
          )
      : label(
          `Constant must be a whole number from 0 to ${maxConstant}.`,
          `Constant 0 ਤੋਂ ${maxConstant} ਤੱਕ ਦੀ ਪੂਰਨ ਸੰਖਿਆ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ।`,
        )
    : label(
        `Coefficient must be a whole number from 1 to ${maxCoefficient}.`,
        `Coefficient 1 ਤੋਂ ${maxCoefficient} ਤੱਕ ਦੀ ਪੂਰਨ ਸੰਖਿਆ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ।`,
      );
  return (
    <>
      <h2 className="lab-module-title">{label("Equation balance", "ਸਮੀਕਰਨ ਦੀ ਤੱਕੜੀ")}</h2>
      <p className="muted">
        {label(
          "Change the equation and follow the steps to isolate x. Use a total at least as large as the constant.",
          "ਸਮੀਕਰਨ ਬਦਲੋ ਅਤੇ x ਨੂੰ ਇਕੱਲਾ ਕਰਨ ਲਈ ਕਦਮ ਵੇਖੋ। ਕੁੱਲ ਘੱਟੋ-ਘੱਟ Constant ਜਿੰਨਾ ਰੱਖੋ।",
        )}
      </p>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Coefficient of x", "x ਦਾ Coefficient")}
          value={coefficientText}
          min={1}
          max={maxCoefficient}
          invalid={!coefficientValid}
          setValue={setCoefficientText}
        />
        <NumberField
          label={label("Added constant", "ਜੋੜਿਆ Constant")}
          value={constantText}
          min={0}
          max={maxConstant}
          invalid={!constantValid}
          setValue={setConstantText}
        />
        <NumberField
          label={label("Right-hand total", "ਸੱਜੇ ਪਾਸੇ ਦਾ ਕੁੱਲ")}
          value={totalText}
          min={minTotal}
          max={maxTotal}
          invalid={!totalValid}
          setValue={setTotalText}
        />
      </div>
      <p role="status" className={message ? "algebra-validation" : "sr-only"}>
        {message}
      </p>
      {solved && (
        <>
          <figure className="diagram-panel">
            <Balance coefficient={coefficient} constant={constant} total={total} />
            <Equation value={`${coefficient}x+${constant}=${total}`} />
            <figcaption>
              {label(
                "The balance represents the equality to solve.",
                "ਤੱਕੜੀ ਉਹ ਬਰਾਬਰੀ ਦਿਖਾਉਂਦੀ ਹੈ ਜਿਸ ਨੂੰ ਹੱਲ ਕਰਨਾ ਹੈ।",
              )}
            </figcaption>
          </figure>
          <p className="equation-result">
            {label("Exact solution", "ਸਹੀ ਹੱਲ")}{" "}
            <span aria-hidden="true">· x = </span>
            <output
              data-testid="equation-solution"
              aria-label={label("Value of x", "x ਦਾ ਮੁੱਲ")}
              aria-live="polite"
            >
              {solved.solution.denominator === 1
                ? solved.solution.numerator
                : `${solved.solution.numerator}/${solved.solution.denominator}`}
            </output>
          </p>
          <WorkedSteps
            key={`${coefficient},${constant},${total}`}
            steps={equationSteps(coefficient, constant, total)}
          />
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Fraction calculator (`Ha`, steps `Wa`, inputs `Ce`)                 */
/* ------------------------------------------------------------------ */

/** `Wa` — worked steps for a fraction calculation. */
function fractionCalcSteps(
  operator: string,
  first: Fraction,
  second: Fraction,
  model: NonNullable<ReturnType<typeof calculateFractions>>,
): WorkedStep[] {
  const { left, right, raw, reduced, divisor } = model;
  const symbol = operatorSymbol(operator);
  const frac = ({ numerator, denominator }: Fraction) =>
    String.raw`\frac{${numerator}}{${denominator}}`;
  const start = `${frac(first)}${symbol}${frac(second)}`;
  const isAddSub = operator === "add" || operator === "subtract";
  const steps: WorkedStep[] = [
    workedStep(
      start,
      "Start with the two given fractions.",
      "ਦਿੱਤੀਆਂ ਦੋ ਭਿੰਨਾਂ ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ।",
    ),
  ];
  if (isAddSub) {
    steps.push(
      workedStep(
        `${start}=${frac(left)}${symbol}${frac(right)}`,
        `Use the shared denominator ${left.denominator}. Multiply the top and bottom of each fraction by the same factor.`,
        `ਸਾਂਝਾ Denominator ${left.denominator} ਵਰਤੋ। ਹਰ ਭਿੰਨ ਦੇ ਉੱਪਰ ਅਤੇ ਹੇਠਾਂ ਇੱਕੋ ਗੁਣਕ ਨਾਲ ਗੁਣਾ ਕਰੋ।`,
      ),
      workedStep(
        String.raw`\frac{${left.numerator}${symbol}${right.numerator}}{${left.denominator}}=${frac(raw)}`,
        "Combine the counts. The common denominator records the unchanged size of a part.",
        "ਹਿੱਸਿਆਂ ਦੀ ਗਿਣਤੀ ਜੋੜੋ ਜਾਂ ਘਟਾਓ। ਸਾਂਝਾ Denominator ਹਿੱਸੇ ਦਾ ਉਹੀ ਆਕਾਰ ਦੱਸਦਾ ਹੈ।",
      ),
    );
  } else {
    if (operator === "divide") {
      steps.push(
        workedStep(
          String.raw`${start}=${frac(left)}\times${frac(right)}`,
          "Take the reciprocal of the nonzero divisor and replace division with multiplication.",
          "ਸਿਫ਼ਰ ਤੋਂ ਵੱਖਰੇ Divisor ਦਾ Reciprocal ਲਵੋ ਅਤੇ ਭਾਗ ਦੀ ਥਾਂ ਗੁਣਾ ਕਰੋ।",
        ),
      );
    }
    steps.push(
      workedStep(
        String.raw`\frac{${left.numerator}\times${right.numerator}}{${left.denominator}\times${right.denominator}}=${frac(raw)}`,
        "Multiply numerator by numerator and denominator by denominator.",
        "Numerators ਦਾ ਆਪਸ ਵਿੱਚ ਅਤੇ Denominators ਦਾ ਆਪਸ ਵਿੱਚ ਗੁਣਾ ਕਰੋ।",
      ),
    );
  }
  if (divisor > 1 || raw.denominator === 1) {
    const simplified =
      divisor > 1
        ? String.raw`\frac{${raw.numerator}\div${divisor}}{${raw.denominator}\div${divisor}}`
        : frac(raw);
    steps.push(
      workedStep(
        `${simplified}=${formatFractionTex(reduced)}`,
        divisor > 1
          ? `Divide both numbers by ${divisor} to simplify.`
          : "A denominator of one describes a whole number.",
        divisor > 1
          ? `ਸਰਲ ਕਰਨ ਲਈ ਦੋਹਾਂ ਸੰਖਿਆਵਾਂ ਨੂੰ ${divisor} ਨਾਲ ਭਾਗ ਦਿਓ।`
          : "ਇੱਕ Denominator ਪੂਰਨ ਸੰਖਿਆ ਦੱਸਦਾ ਹੈ।",
      ),
    );
  }
  return steps;
}

/** `Ce` — one fraction input group (numerator + denominator fields). */
function FractionInputGroup({
  legend,
  numeratorLabel,
  denominatorLabel,
  draft,
  setDraft,
}: {
  legend: string;
  numeratorLabel: string;
  denominatorLabel: string;
  draft: { numerator: string; denominator: string };
  setDraft: (draft: { numerator: string; denominator: string }) => void;
}) {
  const denominator = parseInput(draft.denominator);
  const { maxDenominator } = FRACTION_LIMITS;
  const denominatorValid = isInRange(denominator, 1, maxDenominator);
  const maxNumerator = denominatorValid ? denominator : maxDenominator;
  return (
    <fieldset className="fraction-input-group">
      <legend>{legend}</legend>
      <div className="fraction-fields">
        <NumberField
          label={numeratorLabel}
          value={draft.numerator}
          min={0}
          max={maxNumerator}
          invalid={!isInRange(parseInput(draft.numerator), 0, maxNumerator)}
          setValue={(numerator) => setDraft({ ...draft, numerator })}
        />
        <NumberField
          label={denominatorLabel}
          value={draft.denominator}
          min={1}
          max={maxDenominator}
          invalid={!denominatorValid}
          setValue={(denominator) => setDraft({ ...draft, denominator })}
        />
      </div>
    </fieldset>
  );
}

function FractionCalculator({
  operator,
  onOperatorChange,
}: {
  operator: string;
  onOperatorChange: (operator: string) => void;
}) {
  const label = useLabel();
  const [firstDraft, setFirstDraft] = useState(() =>
    operator === "add"
      ? { numerator: "1", denominator: "2" }
      : { numerator: "2", denominator: "3" },
  );
  const [secondDraft, setSecondDraft] = useState(() =>
    operator === "add"
      ? { numerator: "1", denominator: "3" }
      : { numerator: "3", denominator: "4" },
  );
  const toFraction = (draft: { numerator: string; denominator: string }): Fraction => ({
    numerator: parseInput(draft.numerator),
    denominator: parseInput(draft.denominator),
  });
  const first = toFraction(firstDraft);
  const second = toFraction(secondDraft);
  const model = calculateFractions(
    operator as "add" | "subtract" | "multiply" | "divide",
    first,
    second,
  );
  const { maxDenominator } = FRACTION_LIMITS;
  const divideByZero =
    operator === "divide" &&
    second.numerator === 0 &&
    isInRange(second.denominator, 1, maxDenominator) &&
    validateFraction(first.numerator, first.denominator) !== null;
  return (
    <>
      <h2 className="lab-module-title">{label("Fraction calculator", "ਭਿੰਨਾਂ ਦਾ ਕੈਲਕੁਲੇਟਰ")}</h2>
      <p className="muted">
        {label(
          `Enter fractions from zero to one. Use denominators from 1 to ${maxDenominator}.`,
          `ਸਿਫ਼ਰ ਤੋਂ ਇੱਕ ਤੱਕ ਦੀਆਂ ਭਿੰਨਾਂ ਦਿਓ। Denominators 1 ਤੋਂ ${maxDenominator} ਤੱਕ ਰੱਖੋ।`,
        )}
      </p>
      <label className="field inline-field number-operation-picker">
        {label("Fraction operation", "ਭਿੰਨਾਂ ਦੀ ਕਿਰਿਆ")}
        <select
          value={operator}
          onChange={(event) => {
            const found = OPERATORS.find((option) => option.id === event.currentTarget.value);
            if (found) onOperatorChange(found.id);
          }}
        >
          {OPERATORS.map(({ id, en, pa }) => (
            <option key={id} value={id}>
              {label(en, pa)}
            </option>
          ))}
        </select>
      </label>
      <div className="fraction-inputs">
        <FractionInputGroup
          legend={label("First fraction", "ਪਹਿਲੀ ਭਿੰਨ")}
          numeratorLabel={label("First numerator", "ਪਹਿਲਾ Numerator")}
          denominatorLabel={label("First denominator", "ਪਹਿਲਾ Denominator")}
          draft={firstDraft}
          setDraft={setFirstDraft}
        />
        <FractionInputGroup
          legend={label("Second fraction", "ਦੂਜੀ ਭਿੰਨ")}
          numeratorLabel={label("Second numerator", "ਦੂਜਾ Numerator")}
          denominatorLabel={label("Second denominator", "ਦੂਜਾ Denominator")}
          draft={secondDraft}
          setDraft={setSecondDraft}
        />
      </div>
      {model ? (
        <>
          <p className="equation-result">
            {label("Exact result", "ਸਹੀ ਨਤੀਜਾ")}{" "}
            <output data-testid="fraction-result" aria-live="polite">
              {model.reduced.denominator === 1
                ? model.reduced.numerator
                : `${model.reduced.numerator}/${model.reduced.denominator}`}
            </output>
          </p>
          <figure className="diagram-panel">
            <FractionCalc operator={operator as "add" | "subtract" | "multiply" | "divide"} first={first} second={second} />
          </figure>
          <WorkedSteps
            key={`${operator}:${first.numerator}/${first.denominator}:${second.numerator}/${second.denominator}`}
            steps={fractionCalcSteps(operator, first, second, model)}
          />
        </>
      ) : (
        <p role="status" className="algebra-validation">
          {divideByZero
            ? label("Division by zero is undefined.", "ਸਿਫ਼ਰ ਨਾਲ ਭਾਗ ਪਰਿਭਾਸ਼ਿਤ ਨਹੀਂ ਹੈ।")
            : label(
                `Each denominator must be from 1 to ${maxDenominator}. Each numerator must be from zero to its denominator.`,
                `ਹਰ Denominator 1 ਤੋਂ ${maxDenominator} ਤੱਕ ਅਤੇ ਹਰ Numerator ਸਿਫ਼ਰ ਤੋਂ ਆਪਣੇ Denominator ਤੱਕ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ।`,
              )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Decimals (`Xa`)                                                     */
/* ------------------------------------------------------------------ */

function DecimalsTool({
  operator,
  onOperatorChange,
}: {
  operator: string;
  onOperatorChange: (operator: string) => void;
}) {
  const label = useLabel();
  const [firstText, setFirstText] = useState(() =>
    operator === "divide" ? "1.26" : operator === "subtract" ? "2.50" : "1.2",
  );
  const [secondText, setSecondText] = useState(() =>
    operator === "divide" ? "0.3" : operator === "subtract" ? "0.78" : "0.35",
  );
  const model = calculateDecimals(
    operator as "add" | "subtract" | "multiply" | "divide",
    firstText,
    secondText,
  );
  const divisorIsZero =
    operator === "divide" &&
    (() => {
      const parsed = parseDecimal(secondText);
      return parsed?.units === 0;
    })();
  const symbol = operatorSymbol(operator);
  const titles: Record<string, string> = {
    add: label("Add decimals", "ਦਸ਼ਮਲਵ ਸੰਖਿਆਵਾਂ ਜੋੜੋ"),
    subtract: label("Subtract decimals", "ਦਸ਼ਮਲਵ ਸੰਖਿਆਵਾਂ ਘਟਾਓ"),
    multiply: label("Multiply decimals", "ਦਸ਼ਮਲਵ ਸੰਖਿਆਵਾਂ ਦਾ ਗੁਣਾ ਕਰੋ"),
    divide: label("Divide decimals", "ਦਸ਼ਮਲਵ ਸੰਖਿਆਵਾਂ ਦਾ ਭਾਗ ਕਰੋ"),
  };
  const resultLabels: Record<string, string> = {
    add: label("Exact sum", "ਸਹੀ ਜੋੜ"),
    subtract: label("Exact difference", "ਸਹੀ ਅੰਤਰ"),
    multiply: label("Exact product", "ਸਹੀ ਗੁਣਨਫਲ"),
    divide: label("Exact quotient", "ਸਹੀ ਭਾਗਫਲ"),
  };
  return (
    <>
      <h2 className="lab-module-title">{titles[operator]}</h2>
      <p className="muted">
        {label(
          "Use numbers from 0 to 999.999 with up to three places after the decimal point.",
          "0 ਤੋਂ 999.999 ਤੱਕ ਦੀਆਂ ਸੰਖਿਆਵਾਂ ਵਰਤੋ ਅਤੇ ਦਸ਼ਮਲਵ ਬਿੰਦੂ ਤੋਂ ਬਾਅਦ ਵੱਧ ਤੋਂ ਵੱਧ ਤਿੰਨ ਅੰਕ ਰੱਖੋ।",
        )}
      </p>
      <label className="field inline-field number-operation-picker">
        {label("Decimal operation", "ਦਸ਼ਮਲਵ ਕਿਰਿਆ")}
        <select
          value={operator}
          onChange={(event) => {
            const found = OPERATORS.find((option) => option.id === event.currentTarget.value);
            if (found) onOperatorChange(found.id);
          }}
        >
          {OPERATORS.map(({ id, en, pa }) => (
            <option key={id} value={id}>
              {label(en, pa)}
            </option>
          ))}
        </select>
      </label>
      <div className="operands algebra-operands">
        <label className="field">
          {label("First decimal", "ਪਹਿਲੀ ਦਸ਼ਮਲਵ ਸੰਖਿਆ")}
          <input
            type="text"
            inputMode="decimal"
            maxLength={12}
            value={firstText}
            aria-invalid={!parseDecimal(firstText)}
            onChange={(event) => setFirstText(event.currentTarget.value)}
          />
        </label>
        <label className="field">
          {label("Second decimal", "ਦੂਜੀ ਦਸ਼ਮਲਵ ਸੰਖਿਆ")}
          <input
            type="text"
            inputMode="decimal"
            maxLength={12}
            value={secondText}
            aria-invalid={!parseDecimal(secondText) || divisorIsZero}
            onChange={(event) => setSecondText(event.currentTarget.value)}
          />
        </label>
        {model && (
          <div className="lab-result">
            <span>{resultLabels[operator]}</span>
            <output
              data-testid={operator === "add" ? "decimal-sum" : "decimal-result"}
              aria-live="polite"
            >
              {model.operator === "divide"
                ? decimalOrFraction({
                    numerator: model.numerator ?? 0,
                    denominator: model.denominator ?? 1,
                    decimal: model.decimal ?? model.result,
                    exact: model.exact ?? false,
                  })
                : model.result}
            </output>
          </div>
        )}
      </div>
      {model?.operator === "divide" ? (
        <figure className="diagram-panel">
          <DecimalQuotient model={model} />
        </figure>
      ) : model ? (
        <figure className="diagram-panel">
          {model.operator === "multiply" ? (
            <DecimalProduct product={model} />
          ) : (
            <DecimalChart
              left={model.left}
              right={model.right}
              result={model.result}
              operator={model.operator as "add" | "subtract"}
            />
          )}
          <Equation value={`${model.left}${symbol}${model.right}=${model.result}`} />
          <figcaption>
            {operator === "multiply"
              ? label(
                  "Multiply the integers, then use the total number of decimal places from the two factors.",
                  "Integers ਦਾ ਗੁਣਾ ਕਰੋ, ਫਿਰ ਦੋਹਾਂ ਗੁਣਕਾਂ ਦੀਆਂ ਕੁੱਲ ਦਸ਼ਮਲਵ ਥਾਵਾਂ ਵਰਤੋ।",
                )
              : label(
                  "The points line up. Any trailing zeros keep the places aligned and leave the value unchanged.",
                  "ਬਿੰਦੂ ਇਕਸਾਰ ਹਨ। ਅੰਤ ਦੇ ਸਿਫ਼ਰ ਸਥਾਨ ਇਕਸਾਰ ਰੱਖਦੇ ਹਨ ਅਤੇ ਮੁੱਲ ਉਹੀ ਰਹਿੰਦਾ ਹੈ।",
                )}
          </figcaption>
        </figure>
      ) : (
        <p className="algebra-validation" role="status">
          {divisorIsZero
            ? label("The divisor must be greater than zero.", "ਭਾਜਕ ਸਿਫ਼ਰ ਤੋਂ ਵੱਡਾ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ।")
            : label(
                "Enter two valid numbers. Use a dot for the decimal point.",
                "ਦੋ ਠੀਕ ਸੰਖਿਆਵਾਂ ਦਿਓ। ਦਸ਼ਮਲਵ ਬਿੰਦੂ ਲਈ . ਵਰਤੋ।",
              )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Signed number line (`Ka`)                                           */
/* ------------------------------------------------------------------ */

function SignedLineTool({
  operation,
  onOperationChange,
}: {
  operation: "add" | "subtract";
  onOperationChange: (operation: "add" | "subtract") => void;
}) {
  const label = useLabel();
  const [firstText, setFirstText] = useState("-3");
  const [secondText, setSecondText] = useState("5");
  const first = parseInput(firstText);
  const second = parseInput(secondText);
  const model = signedCalc(operation, first, second);
  return (
    <>
      <h2 className="lab-module-title">{label("Signed number line", "ਚਿੰਨ੍ਹ ਵਾਲੀ ਸੰਖਿਆ ਰੇਖਾ")}</h2>
      <label className="field inline-field number-operation-picker">
        {label("Signed operation", "ਚਿੰਨ੍ਹ ਵਾਲੀ ਕਿਰਿਆ")}
        <select
          value={operation}
          onChange={(event) =>
            onOperationChange(event.currentTarget.value === "subtract" ? "subtract" : "add")
          }
        >
          <option value="add">{label("Add", "ਜੋੜੋ")}</option>
          <option value="subtract">{label("Subtract", "ਘਟਾਓ")}</option>
        </select>
      </label>
      <div className="operands algebra-operands">
        <NumberField
          label={label("First integer", "ਪਹਿਲਾ Integer")}
          value={firstText}
          min={-SIGNED_LIMIT}
          max={SIGNED_LIMIT}
          invalid={!isInRange(first, -SIGNED_LIMIT, SIGNED_LIMIT)}
          setValue={setFirstText}
        />
        <NumberField
          label={label("Second integer", "ਦੂਜਾ Integer")}
          value={secondText}
          min={-SIGNED_LIMIT}
          max={SIGNED_LIMIT}
          invalid={!isInRange(second, -SIGNED_LIMIT, SIGNED_LIMIT)}
          setValue={setSecondText}
        />
        {model && (
          <div className="lab-result">
            <span>{label("Result", "ਨਤੀਜਾ")}</span>
            <output data-testid="signed-result" aria-live="polite">
              {model.result}
            </output>
          </div>
        )}
      </div>
      {model ? (
        <figure className="diagram-panel">
          <SignedNumberLine start={first} movement={model.movement} result={model.result} />
          <Equation
            value={`${first}${operation === "add" ? "+" : "-"}${second < 0 ? `(${second})` : second}=${model.result}`}
          />
          <figcaption>
            {label(
              "Start at the first integer. Addition follows the second sign, and subtraction reverses it.",
              "ਪਹਿਲੇ Integer ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ। ਜੋੜ ਦੂਜੇ ਚਿੰਨ੍ਹ ਵੱਲ ਅਤੇ ਘਟਾਓ ਉਸ ਦੀ ਉਲਟੀ ਦਿਸ਼ਾ ਵੱਲ ਜਾਂਦਾ ਹੈ।",
            )}
          </figcaption>
        </figure>
      ) : (
        <p role="status" className="algebra-validation">
          {label(
            `Use two integers from −${SIGNED_LIMIT} to ${SIGNED_LIMIT}.`,
            `−${SIGNED_LIMIT} ਤੋਂ ${SIGNED_LIMIT} ਤੱਕ ਦੋ Integers ਵਰਤੋ।`,
          )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Powers and roots (`Ya`, `_a`, `Ja`)                                 */
/* ------------------------------------------------------------------ */

function PowerTool() {
  const label = useLabel();
  const [baseText, setBaseText] = useState("-3");
  const [exponentText, setExponentText] = useState("2");
  const base = parseInput(baseText);
  const exponent = parseInput(exponentText);
  const isZeroToZero = base === 0 && exponent === 0;
  const result = powerValue(base, exponent);
  return (
    <>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Base", "Base")}
          value={baseText}
          min={-POWER_LIMITS.base}
          max={POWER_LIMITS.base}
          invalid={!isInRange(base, -POWER_LIMITS.base, POWER_LIMITS.base)}
          setValue={setBaseText}
        />
        <NumberField
          label={label("Exponent", "Exponent")}
          value={exponentText}
          min={0}
          max={POWER_LIMITS.exponent}
          invalid={!isInRange(exponent, 0, POWER_LIMITS.exponent) || isZeroToZero}
          setValue={setExponentText}
        />
        {result !== null && (
          <div className="lab-result">
            <span>{label("Exact power", "ਸਹੀ ਘਾਤ")}</span>
            <output data-testid="power-result" aria-live="polite">
              {result}
            </output>
          </div>
        )}
      </div>
      {result !== null ? (
        <figure className="diagram-panel">
          <PowerDiagram base={base} exponent={exponent} result={result} />
        </figure>
      ) : (
        <p role="status" className="algebra-validation">
          {isZeroToZero
            ? label(
                "Choose a positive exponent when the base is zero.",
                "Base ਸਿਫ਼ਰ ਹੋਵੇ ਤਾਂ ਧਨਾਤਮਕ Exponent ਚੁਣੋ।",
              )
            : label(
                `Use an integer base from −${POWER_LIMITS.base} to ${POWER_LIMITS.base} and an exponent from 0 to ${POWER_LIMITS.exponent}.`,
                `−${POWER_LIMITS.base} ਤੋਂ ${POWER_LIMITS.base} ਤੱਕ Integer Base ਅਤੇ 0 ਤੋਂ ${POWER_LIMITS.exponent} ਤੱਕ Exponent ਵਰਤੋ।`,
              )}
        </p>
      )}
    </>
  );
}

function RootTool() {
  const label = useLabel();
  const [valueText, setValueText] = useState("25");
  const value = parseInput(valueText);
  const model = rootInfo(value);
  return (
    <>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Number under the root", "ਵਰਗਮੂਲ ਹੇਠ ਸੰਖਿਆ")}
          value={valueText}
          min={0}
          max={ROOT_LIMIT}
          invalid={!model}
          setValue={setValueText}
        />
        {model && (
          <div className="lab-result">
            <span>{label("Exact root", "ਸਹੀ ਵਰਗਮੂਲ")}</span>
            <output data-testid="root-result" aria-live="polite">
              {model.exact ? model.decimal : "√" + value}
            </output>
          </div>
        )}
      </div>
      {model ? (
        <figure className="diagram-panel">
          <RootDiagram radicand={value} />
        </figure>
      ) : (
        <p role="status" className="algebra-validation">
          {label(`Use a whole number from 0 to ${ROOT_LIMIT}.`, `0 ਤੋਂ ${ROOT_LIMIT} ਤੱਕ ਪੂਰਨ ਸੰਖਿਆ ਵਰਤੋ।`)}
        </p>
      )}
    </>
  );
}

function PowersAndRootsTool({
  mode,
  onModeChange,
}: {
  mode: "power" | "root";
  onModeChange: (mode: "power" | "root") => void;
}) {
  const label = useLabel();
  return (
    <>
      <h2 className="lab-module-title">{label("Powers and square roots", "ਘਾਤਾਂ ਅਤੇ ਵਰਗਮੂਲ")}</h2>
      <label className="field inline-field number-operation-picker">
        {label("Powers and roots operation", "ਘਾਤ ਅਤੇ ਵਰਗਮੂਲ ਦੀ ਕਿਰਿਆ")}
        <select
          value={mode}
          onChange={(event) =>
            onModeChange(event.currentTarget.value === "root" ? "root" : "power")
          }
        >
          <option value="power">{label("Integer power", "ਪੂਰਨ ਘਾਤ")}</option>
          <option value="root">{label("Square root", "ਵਰਗਮੂਲ")}</option>
        </select>
      </label>
      {mode === "power" ? <PowerTool /> : <RootTool />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Inequality (`Za`)                                                   */
/* ------------------------------------------------------------------ */

const INEQUALITY_DISPLAY: Record<string, string> = {
  "<": "<",
  "<=": "≤",
  ">": ">",
  ">=": "≥",
};

function InequalityTool() {
  const label = useLabel();
  const [coefficientText, setCoefficientText] = useState("-2");
  const [constantText, setConstantText] = useState("3");
  const [totalText, setTotalText] = useState("7");
  const [relation, setRelation] = useState<string>("<");
  const coefficient = parseInput(coefficientText);
  const constant = parseInput(constantText);
  const total = parseInput(totalText);
  const { coefficient: maxCoefficient, constant: maxConstant } = INEQUALITY_LIMITS;
  const solved = solveInequality(
    coefficient,
    constant,
    relation as (typeof INEQUALITY_OPERATORS)[number],
    total,
  );
  const shown =
    solved &&
    (solved.denominator === 1
      ? formatMinus(solved.numerator)
      : `${formatMinus(solved.numerator)}/${solved.denominator}`);
  return (
    <>
      <h2 className="lab-module-title">{label("Solve a linear inequality", "ਰੇਖੀ ਅਸਮਾਨਤਾ ਹੱਲ ਕਰੋ")}</h2>
      <p className="muted">
        {label(
          "Use ax + b compared with c. Change the sign of a to see when the solution reverses.",
          "ax + b ਦੀ c ਨਾਲ ਤੁਲਨਾ ਵਰਤੋ। ਹੱਲ ਦੀ ਦਿਸ਼ਾ ਕਦੋਂ ਉਲਟਦੀ ਹੈ, ਦੇਖਣ ਲਈ a ਦਾ ਚਿੰਨ੍ਹ ਬਦਲੋ।",
        )}
      </p>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Coefficient of x", "x ਦਾ ਗੁਣਾਂਕ")}
          value={coefficientText}
          min={-maxCoefficient}
          max={maxCoefficient}
          invalid={coefficient === 0 || !isInRange(coefficient, -maxCoefficient, maxCoefficient)}
          setValue={setCoefficientText}
        />
        <NumberField
          label={label("Added constant", "ਜੋੜਿਆ ਅਚਲ ਮੁੱਲ")}
          value={constantText}
          min={-maxConstant}
          max={maxConstant}
          invalid={!isInRange(constant, -maxConstant, maxConstant)}
          setValue={setConstantText}
        />
        <NumberField
          label={label("Right-hand value", "ਸੱਜੇ ਪਾਸੇ ਦਾ ਮੁੱਲ")}
          value={totalText}
          min={-maxConstant}
          max={maxConstant}
          invalid={!isInRange(total, -maxConstant, maxConstant)}
          setValue={setTotalText}
        />
      </div>
      <label className="field inline-field">
        {label("Comparison", "ਤੁਲਨਾ")}
        <select
          value={relation}
          onChange={(event) => {
            const found = INEQUALITY_OPERATORS.find((op) => op === event.currentTarget.value);
            if (found) setRelation(found);
          }}
        >
          {INEQUALITY_OPERATORS.map((op) => (
            <option key={op} value={op}>
              {INEQUALITY_DISPLAY[op]}
            </option>
          ))}
        </select>
      </label>
      {solved ? (
        <>
          <p className="equation-result linear-result">
            {label("Solution", "ਹੱਲ")}{" "}
            <output data-testid="inequality-solution" aria-live="polite">
              x {INEQUALITY_DISPLAY[solved.relation]} {shown}
            </output>
          </p>
          <figure className="diagram-panel">
            <InequalityDiagram solution={solved} />
            <figcaption>
              {solved.inclusive
                ? label("The filled endpoint is included.", "ਭਰਿਆ ਹੱਦ-ਬਿੰਦੂ ਸ਼ਾਮਲ ਹੈ।")
                : label("The open endpoint is excluded.", "ਖੁੱਲ੍ਹਾ ਹੱਦ-ਬਿੰਦੂ ਸ਼ਾਮਲ ਨਹੀਂ ਹੈ।")}
            </figcaption>
          </figure>
          <WorkedSteps
            key={`${coefficient}:${constant}:${relation}:${total}`}
            steps={[
              workedStep(
                `${formatLinearTerm(coefficient, constant)}${INEQUALITY_TEX[relation as (typeof INEQUALITY_OPERATORS)[number]]}${total}`,
                "Start with the original inequality.",
                "ਮੂਲ ਅਸਮਾਨਤਾ ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ।",
              ),
              workedStep(
                `${formatLinearTerm(coefficient, 0)}${INEQUALITY_TEX[relation as (typeof INEQUALITY_OPERATORS)[number]]}${total - constant}`,
                `Subtract ${formatMinus(constant)} from both sides.`,
                `ਦੋਹਾਂ ਪਾਸਿਆਂ ਤੋਂ ${formatMinus(constant)} ਘਟਾਓ।`,
              ),
              workedStep(
                `x${INEQUALITY_TEX[solved.relation]}${formatFractionTex({ numerator: solved.numerator, denominator: solved.denominator })}`,
                coefficient < 0
                  ? "Divide by a negative number and reverse the comparison."
                  : "Divide by a positive number and keep the comparison.",
                coefficient < 0
                  ? "ਰਿਣਾਤਮਕ ਸੰਖਿਆ ਨਾਲ ਭਾਗ ਦਿਓ ਅਤੇ ਤੁਲਨਾ ਉਲਟਾਓ।"
                  : "ਧਨਾਤਮਕ ਸੰਖਿਆ ਨਾਲ ਭਾਗ ਦਿਓ ਅਤੇ ਤੁਲਨਾ ਉਹੀ ਰੱਖੋ।",
              ),
            ]}
          />
        </>
      ) : (
        <p role="status" className="algebra-validation">
          {label(
            `Use a nonzero coefficient from −${maxCoefficient} to ${maxCoefficient} and integer constants from −${maxConstant} to ${maxConstant}.`,
            `−${maxCoefficient} ਤੋਂ ${maxCoefficient} ਤੱਕ ਸਿਫ਼ਰ ਤੋਂ ਵੱਖਰਾ ਗੁਣਾਂਕ ਅਤੇ −${maxConstant} ਤੋਂ ${maxConstant} ਤੱਕ ਪੂਰਨ ਅਚਲ ਮੁੱਲ ਵਰਤੋ।`,
          )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Linear graph (`et`)                                                 */
/* ------------------------------------------------------------------ */

function LinearGraphTool() {
  const label = useLabel();
  const [slopeText, setSlopeText] = useState("-1");
  const [interceptText, setInterceptText] = useState("2");
  const [xText, setXText] = useState("3");
  const slope = parseInput(slopeText);
  const intercept = parseInput(interceptText);
  const x = parseInput(xText);
  const model = linearGraphPoint(slope, intercept, x);
  return (
    <>
      <h2 className="lab-module-title">{label("Graph a linear function", "ਰੇਖੀ Function ਦਾ Graph ਬਣਾਓ")}</h2>
      <p className="muted">
        {label(
          "Change the slope, starting height or input. The dashed path shows one step right and the matching change in y.",
          "Slope, ਸ਼ੁਰੂਆਤੀ ਉਚਾਈ ਜਾਂ Input ਬਦਲੋ। ਟੁੱਟੀ ਰੇਖਾ ਇੱਕ ਕਦਮ ਸੱਜੇ ਅਤੇ y ਵਿੱਚ ਉਸ ਨਾਲ ਜੁੜਿਆ ਬਦਲਾਅ ਦਿਖਾਉਂਦੀ ਹੈ।",
        )}
      </p>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Slope", "Slope")}
          value={slopeText}
          min={-LINEAR_BOUND}
          max={LINEAR_BOUND}
          invalid={!isInRange(slope, -LINEAR_BOUND, LINEAR_BOUND)}
          setValue={setSlopeText}
        />
        <NumberField
          label={label("Y-intercept", "Y-intercept")}
          value={interceptText}
          min={-LINEAR_BOUND}
          max={LINEAR_BOUND}
          invalid={!isInRange(intercept, -LINEAR_BOUND, LINEAR_BOUND)}
          setValue={setInterceptText}
        />
        <NumberField
          label={label("Input x", "Input x")}
          value={xText}
          min={-LINEAR_BOUND}
          max={LINEAR_BOUND}
          invalid={!isInRange(x, -LINEAR_BOUND, LINEAR_BOUND)}
          setValue={setXText}
        />
      </div>
      {model ? (
        <>
          <p className="equation-result linear-result">
            {label("Selected point", "ਚੁਣਿਆ ਬਿੰਦੂ")}{" "}
            <output data-testid="graph-point" aria-live="polite">
              ({formatMinus(x)}, {formatMinus(model.y)})
            </output>
          </p>
          <figure className="diagram-panel">
            <Equation value={`y=${formatLinearTerm(slope, intercept)}`} />
            <LinearGraph slope={slope} intercept={intercept} x={x} />
            <figcaption>
              {label(
                `At x = ${formatMinus(x)}, y = ${formatMinus(model.y)}. One step right changes y by ${formatMinus(slope)}.`,
                `x = ${formatMinus(x)} ਉੱਤੇ y = ${formatMinus(model.y)} ਹੈ। ਸੱਜੇ ਵੱਲ ਇੱਕ ਕਦਮ ਨਾਲ y ਵਿੱਚ ${formatMinus(slope)} ਦਾ ਬਦਲਾਅ ਹੈ।`,
              )}
            </figcaption>
          </figure>
        </>
      ) : (
        <p role="status" className="algebra-validation">
          {label(`Use integers from −${LINEAR_BOUND} to ${LINEAR_BOUND}.`, `−${LINEAR_BOUND} ਤੋਂ ${LINEAR_BOUND} ਤੱਕ Integers ਵਰਤੋ।`)}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Systems (`J`, `at`, `tt`)                                           */
/* ------------------------------------------------------------------ */

/** `J` — a fieldset of coefficient inputs for one equation/polynomial. */
function CoefficientFields({
  title,
  names,
  bounds,
  values,
  onChange,
}: {
  title: string;
  names: string[];
  bounds: number[];
  values: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <fieldset className="coefficient-fields">
      <legend>{title}</legend>
      <div className="operands algebra-operands">
        {values.map((value, i) => (
          <NumberField
            key={i}
            label={names[i]}
            value={value}
            min={-bounds[i]}
            max={bounds[i]}
            invalid={!isInRange(parseInput(value), -bounds[i], bounds[i])}
            setValue={(next) => {
              const copy = [...values];
              copy[i] = next;
              onChange(copy);
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** `at` — elimination steps for solving a 2x2 system. */
function systemSteps(
  first: [number, number, number],
  second: [number, number, number],
  solution: SystemSolution,
): WorkedStep[] {
  const eliminateY = first[1] !== 0 || second[1] !== 0;
  const keepIndex = eliminateY ? 1 : 0;
  const dropIndex = eliminateY ? 0 : 1;
  const variable = eliminateY ? "x" : "y";
  const a = first[keepIndex];
  const b = second[keepIndex];
  const factor = a !== 0 && b !== 0 ? gcd(a, Math.abs(b)) : 1;
  const multFirst = a === 0 ? 1 : b === 0 ? 0 : Math.abs(b) / factor;
  const multSecond = a === 0 ? 0 : b === 0 ? 1 : (-a * Math.sign(b)) / factor;
  const combinedCoeff = multFirst * first[dropIndex] + multSecond * second[dropIndex];
  const combinedTotal = multFirst * first[2] + multSecond * second[2];
  const combined = combinedCoeff === 0 ? `0=${combinedTotal}` : formatSystemEquation(eliminateY ? [combinedCoeff, 0, combinedTotal] : [0, combinedCoeff, combinedTotal]);
  const otherVariable = eliminateY ? "y" : "x";
  const elimStep =
    multFirst === 1 && multSecond === 1
      ? workedStep(combined, `Add both equations to cancel ${otherVariable}.`, `${otherVariable} ਰੱਦ ਕਰਨ ਲਈ ਦੋਵੇਂ ਸਮੀਕਰਨ ਜੋੜੋ।`)
      : a === 0 || b === 0
        ? workedStep(
            combined,
            `Equation ${a === 0 ? 1 : b === 0 ? 2 : 0} already has no ${otherVariable} term.`,
            `ਸਮੀਕਰਨ ${a === 0 ? 1 : b === 0 ? 2 : 0} ਵਿੱਚ ਪਹਿਲਾਂ ਹੀ ${otherVariable} ਪਦ ਨਹੀਂ ਹੈ।`,
          )
        : workedStep(
            combined,
            `Multiply equation 1 by ${multFirst} and equation 2 by ${multSecond}. Add the results to cancel ${otherVariable}.`,
            `ਸਮੀਕਰਨ 1 ਨੂੰ ${multFirst} ਅਤੇ ਸਮੀਕਰਨ 2 ਨੂੰ ${multSecond} ਨਾਲ ਗੁਣਾ ਕਰੋ। ${otherVariable} ਰੱਦ ਕਰਨ ਲਈ ਨਤੀਜੇ ਜੋੜੋ।`,
          );
  const steps: WorkedStep[] = [
    workedStep(
      String.raw`\begin{cases}${formatSystemEquation(first)}\\${formatSystemEquation(second)}\end{cases}`,
      "Start with both equations.",
      "ਦੋਹਾਂ ਸਮੀਕਰਨਾਂ ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ।",
    ),
    elimStep,
  ];
  if (solution.kind === "unique") {
    const fraction = (value: Fraction) => formatFractionTex(value);
    const check = ([p, q, r]: [number, number, number]) =>
      `${p}\\left(${fraction(solution.x)}\\right)+\\left(${q}\\right)\\left(${fraction(solution.y)}\\right)=${r}`;
    const withY = first[1] === 0 ? second : first;
    const [qa, qb, qc] = withY;
    steps.push(
      workedStep(
        `${variable}=\\frac{${combinedTotal}}{${combinedCoeff}}=${fraction(solution.kind === "unique" ? (variable === "x" ? solution.x : solution.y) : { numerator: 0, denominator: 1 })}`,
        "Divide both sides by the remaining coefficient.",
        "ਦੋਹਾਂ ਪਾਸਿਆਂ ਨੂੰ ਬਾਕੀ ਗੁਣਾਂਕ ਨਾਲ ਭਾਗ ਦਿਓ।",
      ),
      workedStep(
        `y=\\frac{${qc}-\\left(${qa}\\right)\\left(${fraction(solution.x)}\\right)}{${qb}}=${fraction(solution.y)}`,
        "Put x into an original equation containing y. Subtract its x term and divide by the y coefficient.",
        "x ਨੂੰ y ਵਾਲੇ ਮੂਲ ਸਮੀਕਰਨ ਵਿੱਚ ਰੱਖੋ। x ਵਾਲਾ ਪਦ ਘਟਾਓ ਅਤੇ y ਦੇ ਗੁਣਾਂਕ ਨਾਲ ਭਾਗ ਦਿਓ।",
      ),
      workedStep(
        String.raw`\begin{gathered}${check(first)}\\${check(second)}\end{gathered}`,
        "Substitute the point into both original equations. Both equalities hold.",
        "ਬਿੰਦੂ ਦੋਹਾਂ ਮੂਲ ਸਮੀਕਰਨਾਂ ਵਿੱਚ ਰੱਖੋ। ਦੋਵੇਂ ਬਰਾਬਰੀਆਂ ਸਹੀ ਹਨ।",
      ),
    );
  } else {
    steps.push(
      workedStep(
        combined,
        solution.kind === "parallel"
          ? "The contradiction rules out every pair."
          : "The equations describe the same line, so every point on it satisfies both.",
        solution.kind === "parallel"
          ? "ਇਸ ਵਿਰੋਧ ਕਰਕੇ ਕੋਈ ਜੋੜਾ ਹੱਲ ਨਹੀਂ ਹੈ।"
          : "ਦੋਵੇਂ ਸਮੀਕਰਨ ਇੱਕੋ ਰੇਖਾ ਦੱਸਦੇ ਹਨ, ਇਸ ਲਈ ਉਸ ਦਾ ਹਰ ਬਿੰਦੂ ਦੋਹਾਂ ਨੂੰ ਸਹੀ ਕਰਦਾ ਹੈ।",
      ),
    );
  }
  return steps;
}

function SystemsTool() {
  const label = useLabel();
  const [firstText, setFirstText] = useState(() => SYSTEM_DEFAULTS[0].map(String));
  const [secondText, setSecondText] = useState(() => SYSTEM_DEFAULTS[1].map(String));
  const parseTriple = (values: string[]): [number, number, number] => [
    parseInput(values[0]),
    parseInput(values[1]),
    parseInput(values[2]),
  ];
  const first = parseTriple(firstText);
  const second = parseTriple(secondText);
  const solution = solveSystem(first, second);
  const { coefficient, total } = SYSTEM_LIMITS;
  const bounds = [coefficient, coefficient, total];
  const names = (n: number) => [
    label(`Equation ${n} x coefficient`, `ਸਮੀਕਰਨ ${n} ਦਾ x ਗੁਣਾਂਕ`),
    label(`Equation ${n} y coefficient`, `ਸਮੀਕਰਨ ${n} ਦਾ y ਗੁਣਾਂਕ`),
    label(`Equation ${n} right-hand value`, `ਸਮੀਕਰਨ ${n} ਦਾ ਸੱਜਾ ਮੁੱਲ`),
  ];
  return (
    <>
      <h2 className="lab-module-title">
        {label("Solve two simultaneous equations", "ਦੋ ਸਮਕਾਲੀ ਸਮੀਕਰਨ ਹੱਲ ਕਰੋ")}
      </h2>
      <p className="muted">
        {label(
          "Change each equation and see which points satisfy both lines.",
          "ਹਰ ਸਮੀਕਰਨ ਬਦਲੋ ਅਤੇ ਵੇਖੋ ਕਿਹੜੇ ਬਿੰਦੂ ਦੋਹਾਂ ਰੇਖਾਵਾਂ ਉੱਤੇ ਹਨ।",
        )}
      </p>
      <CoefficientFields
        title={label("Equation 1", "ਸਮੀਕਰਨ 1")}
        names={names(1)}
        bounds={bounds}
        values={firstText}
        onChange={setFirstText}
      />
      <CoefficientFields
        title={label("Equation 2", "ਸਮੀਕਰਨ 2")}
        names={names(2)}
        bounds={bounds}
        values={secondText}
        onChange={setSecondText}
      />
      {solution ? (
        <>
          <p className="equation-result linear-result">
            {label("Solution", "ਹੱਲ")}{" "}
            <output data-testid="system-solution" aria-live="polite">
              {solution.kind === "unique"
                ? `(${formatFractionPlain(solution.x)}, ${formatFractionPlain(solution.y)})`
                : solution.kind === "parallel"
                  ? label("No solution", "ਕੋਈ ਹੱਲ ਨਹੀਂ")
                  : label("Infinitely many solutions", "ਅਨੰਤ ਹੱਲ")}
            </output>
          </p>
          <figure className="diagram-panel">
            <SystemGraph first={first} second={second} solution={solution} />
            <figcaption>
              {label(
                "Solid line for equation 1. Dashed line for equation 2.",
                "ਸਮੀਕਰਨ 1 ਲਈ ਪੂਰੀ ਰੇਖਾ। ਸਮੀਕਰਨ 2 ਲਈ ਟੁੱਟੀ ਰੇਖਾ।",
              )}
            </figcaption>
          </figure>
          <WorkedSteps
            key={[...first, ...second].join(":")}
            steps={systemSteps(first, second, solution)}
          />
        </>
      ) : (
        <p role="status" className="algebra-validation">
          {label(
            "Use integer coefficients from −5 to 5 and right-hand values from −10 to 10. Each equation needs a nonzero x or y coefficient.",
            "−5 ਤੋਂ 5 ਤੱਕ ਪੂਰਨ ਗੁਣਾਂਕ ਅਤੇ −10 ਤੋਂ 10 ਤੱਕ ਸੱਜੇ ਮੁੱਲ ਵਰਤੋ। ਹਰ ਸਮੀਕਰਨ ਵਿੱਚ x ਜਾਂ y ਦਾ ਗੁਣਾਂਕ ਸਿਫ਼ਰ ਤੋਂ ਵੱਖਰਾ ਹੋਵੇ।",
          )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Polynomials (`st`)                                                  */
/* ------------------------------------------------------------------ */

function PolynomialsTool() {
  const label = useLabel();
  const [firstText, setFirstText] = useState(() => POLYNOMIAL_DEFAULTS[0].map(String));
  const [secondText, setSecondText] = useState(() => POLYNOMIAL_DEFAULTS[1].map(String));
  const [xText, setXText] = useState("2");
  const [operation, setOperation] = useState<"add" | "subtract">("add");
  const parseTriple = (values: string[]): [number, number, number] => [
    parseInput(values[0]),
    parseInput(values[1]),
    parseInput(values[2]),
  ];
  const first = parseTriple(firstText);
  const second = parseTriple(secondText);
  const x = parseInput(xText);
  const result = combinePolynomials(first, second, operation);
  const value = result && evaluatePolynomial(result, x);
  const names = (name: string) => [
    `${name} · ${label("x² coefficient", "x² ਗੁਣਾਂਕ")}`,
    `${name} · ${label("x coefficient", "x ਗੁਣਾਂਕ")}`,
    `${name} · ${label("Constant", "ਅਚਲ ਮੁੱਲ")}`,
  ];
  const bounds = [POLYNOMIAL_LIMIT, POLYNOMIAL_LIMIT, POLYNOMIAL_LIMIT];
  return (
    <>
      <h2 className="lab-module-title">{label("Combine polynomials", "ਬਹੁਪਦਾਂ ਨੂੰ ਜੋੜੋ ਜਾਂ ਘਟਾਓ")}</h2>
      <p className="muted">
        {label(
          "Match powers to combine the coefficients. Enter zero for any missing term.",
          "ਗੁਣਾਂਕ ਜੋੜਨ ਜਾਂ ਘਟਾਉਣ ਲਈ ਘਾਤਾਂ ਮਿਲਾਓ। ਗ਼ੈਰਹਾਜ਼ਰ ਪਦ ਲਈ ਸਿਫ਼ਰ ਲਿਖੋ।",
        )}
      </p>
      <CoefficientFields title="P" names={names("P")} bounds={bounds} values={firstText} onChange={setFirstText} />
      <CoefficientFields title="Q" names={names("Q")} bounds={bounds} values={secondText} onChange={setSecondText} />
      <fieldset className="coefficient-fields polynomial-operation">
        <legend>{label("Operation", "ਕਿਰਿਆ")}</legend>
        <div className="button-row">
          <label>
            <input
              type="radio"
              name="polynomial-operation"
              checked={operation === "add"}
              onChange={() => setOperation("add")}
            />
            {label("Add", "ਜੋੜੋ")}
          </label>
          <label>
            <input
              type="radio"
              name="polynomial-operation"
              checked={operation === "subtract"}
              onChange={() => setOperation("subtract")}
            />
            {label("Subtract", "ਘਟਾਓ")}
          </label>
        </div>
      </fieldset>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Evaluate at x", "x ਉੱਤੇ ਮੁੱਲ ਕੱਢੋ")}
          min={-POLYNOMIAL_LIMIT}
          max={POLYNOMIAL_LIMIT}
          invalid={!isInRange(x, -POLYNOMIAL_LIMIT, POLYNOMIAL_LIMIT)}
          value={xText}
          setValue={setXText}
        />
      </div>
      {result ? (
        <>
          <p className="equation-result linear-result">
            {label("Result", "ਨਤੀਜਾ")}{" "}
            <output data-testid="polynomial-result" aria-live="polite">
              {formatPolynomialPlain(result)}
            </output>
          </p>
          <div className="diagram-panel">
            <Equation
              value={`(${formatPolynomialTex(first)})${operation === "add" ? "+" : "-"}(${formatPolynomialTex(second)})=${formatPolynomialTex(result)}`}
            />
            <PolynomialTable first={first} second={second} result={result} operation={operation} />
          </div>
          {value !== null && (
            <p>
              {label(`Value at x = ${x}`, `x = ${x} ਉੱਤੇ ਮੁੱਲ`)}{" "}
              <output data-testid="polynomial-value" aria-live="polite">
                {value}
              </output>
            </p>
          )}
        </>
      ) : null}
      {(!result || value === null) && (
        <p role="status" className="algebra-validation">
          {label(
            "Use integers from −5 to 5 for coefficients and x.",
            "ਗੁਣਾਂਕ ਅਤੇ x ਲਈ −5 ਤੋਂ 5 ਤੱਕ Integers ਵਰਤੋ।",
          )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Products and factors (`nt`, `it`, `ot`, `Le`)                       */
/* ------------------------------------------------------------------ */

function ValidationMessage() {
  const label = useLabel();
  return (
    <p role="status" className="algebra-validation">
      {label("Use integers from −10 to 10.", "−10 ਤੋਂ 10 ਤੱਕ Integers ਵਰਤੋ।")}
    </p>
  );
}

function MultiplyBinomialsTool() {
  const label = useLabel();
  const [aText, setAText] = useState(String(BINOMIAL_DEFAULTS[0][0]));
  const [bText, setBText] = useState(String(BINOMIAL_DEFAULTS[0][1]));
  const [cText, setCText] = useState(String(BINOMIAL_DEFAULTS[1][0]));
  const [dText, setDText] = useState(String(BINOMIAL_DEFAULTS[1][1]));
  const first: [number, number] = [parseInput(aText), parseInput(bText)];
  const second: [number, number] = [parseInput(cText), parseInput(dText)];
  const model = multiplyBinomials(first, second);
  const inRange = (v: number) => isInRange(v, -BINOMIAL_LIMIT, BINOMIAL_LIMIT);
  const field = (
    labelText: string,
    value: string,
    setValue: (v: string) => void,
    parsed: number,
  ) => (
    <NumberField
      label={labelText}
      value={value}
      min={-BINOMIAL_LIMIT}
      max={BINOMIAL_LIMIT}
      invalid={!inRange(parsed)}
      setValue={setValue}
    />
  );
  return (
    <>
      <p className="muted">
        {label(
          "Multiply each row term by each column term, then add like powers.",
          "ਹਰ ਕਤਾਰ ਦੇ ਪਦ ਨੂੰ ਹਰ ਕਾਲਮ ਦੇ ਪਦ ਨਾਲ ਗੁਣਾ ਕਰੋ, ਫਿਰ ਇੱਕੋ ਘਾਤ ਵਾਲੇ ਪਦ ਜੋੜੋ।",
        )}
      </p>
      <fieldset className="coefficient-fields">
        <legend>{label("First binomial", "ਪਹਿਲਾ ਦੋਪਦ")}</legend>
        <div className="operands algebra-operands">
          {field(label("First x coefficient", "ਪਹਿਲਾ x ਗੁਣਾਂਕ"), aText, setAText, first[0])}
          {field(label("First constant", "ਪਹਿਲਾ ਅਚਲ ਮੁੱਲ"), bText, setBText, first[1])}
        </div>
      </fieldset>
      <fieldset className="coefficient-fields">
        <legend>{label("Second binomial", "ਦੂਜਾ ਦੋਪਦ")}</legend>
        <div className="operands algebra-operands">
          {field(label("Second x coefficient", "ਦੂਜਾ x ਗੁਣਾਂਕ"), cText, setCText, second[0])}
          {field(label("Second constant", "ਦੂਜਾ ਅਚਲ ਮੁੱਲ"), dText, setDText, second[1])}
        </div>
      </fieldset>
      {model ? (
        <>
          <p className="equation-result linear-result">
            {label("Product", "ਗੁਣਨਫਲ")}{" "}
            <output data-testid="binomial-result" aria-live="polite">
              {formatPolynomialPlain(model.result)}
            </output>
          </p>
          <div className="diagram-panel">
            <BinomialGrid first={first} second={second} />
            <p>
              {label(
                `The two x terms combine to give a coefficient of ${model.result[1]}.`,
                `ਦੋ x ਪਦ ਮਿਲ ਕੇ ${model.result[1]} ਦਾ ਗੁਣਾਂਕ ਦਿੰਦੇ ਹਨ।`,
              )}
            </p>
          </div>
        </>
      ) : (
        <ValidationMessage />
      )}
    </>
  );
}

function FactorTool() {
  const label = useLabel();
  const [bText, setBText] = useState(String(FACTOR_DEFAULTS[0]));
  const [cText, setCText] = useState(String(FACTOR_DEFAULTS[1]));
  const b = parseInput(bText);
  const c = parseInput(cText);
  const pair = factorQuadraticPair(b, c);
  const inRange = (v: number) => isInRange(v, -BINOMIAL_LIMIT, BINOMIAL_LIMIT);
  const factorText = (a: number, s: number) => `(${formatPolynomialPlain([0, a, s])})`;
  return (
    <>
      <p className="muted">
        {label(
          "Find p and q so p + q equals b and p × q equals c in x² + bx + c.",
          "x² + bx + c ਵਿੱਚ p ਅਤੇ q ਲੱਭੋ ਤਾਂ ਕਿ p + q = b ਅਤੇ p × q = c ਹੋਵੇ।",
        )}
      </p>
      <div className="operands algebra-operands">
        <NumberField
          label={label("x coefficient", "x ਗੁਣਾਂਕ")}
          value={bText}
          min={-BINOMIAL_LIMIT}
          max={BINOMIAL_LIMIT}
          invalid={!inRange(b)}
          setValue={setBText}
        />
        <NumberField
          label={label("Constant", "ਅਚਲ ਮੁੱਲ")}
          value={cText}
          min={-BINOMIAL_LIMIT}
          max={BINOMIAL_LIMIT}
          invalid={!inRange(c)}
          setValue={setCText}
        />
      </div>
      {inRange(b) && inRange(c) ? (
        <>
          <Equation value={formatPolynomialTex([1, b, c])} />
          <p className="equation-result">
            {label("Result", "ਨਤੀਜਾ")}{" "}
            <output data-testid="factorization" aria-live="polite">
              {pair
                ? factorText(1, pair[0]) + factorText(1, pair[1])
                : label("No integer factor pair", "ਪੂਰਨ ਅੰਕਾਂ ਦਾ ਕੋਈ ਗੁਣਨਖੰਡ ਜੋੜਾ ਨਹੀਂ")}
            </output>
          </p>
          {pair ? (
            <div className="diagram-panel">
              <Equation
                value={`(${pair[0]})+(${pair[1]})=${b}\\qquad (${pair[0]})(${pair[1]})=${c}`}
              />
              <BinomialGrid first={[1, pair[0]]} second={[1, pair[1]]} />
            </div>
          ) : (
            <p>
              {label(
                "No two integers have both the required sum and product.",
                "ਕਿਸੇ ਵੀ ਦੋ Integers ਦਾ ਜੋੜ ਅਤੇ ਗੁਣਨਫਲ ਦੋਵੇਂ ਲੋੜ ਅਨੁਸਾਰ ਨਹੀਂ ਹਨ।",
              )}
            </p>
          )}
        </>
      ) : (
        <ValidationMessage />
      )}
    </>
  );
}

function ProductsAndFactorsTool({
  mode,
  onModeChange,
}: {
  mode: "multiply" | "factor";
  onModeChange: (mode: "multiply" | "factor") => void;
}) {
  const label = useLabel();
  return (
    <>
      <h2 className="lab-module-title">
        {label("Multiply and factor polynomials", "ਬਹੁਪਦਾਂ ਦਾ ਗੁਣਾ ਅਤੇ ਗੁਣਨਖੰਡੀਕਰਨ")}
      </h2>
      <fieldset className="coefficient-fields polynomial-operation">
        <legend>{label("Operation", "ਕਿਰਿਆ")}</legend>
        <div className="button-row">
          <label>
            <input
              type="radio"
              name="product-mode"
              checked={mode === "multiply"}
              onChange={() => onModeChange("multiply")}
            />
            {label("Multiply", "ਗੁਣਾ ਕਰੋ")}
          </label>
          <label>
            <input
              type="radio"
              name="product-mode"
              checked={mode === "factor"}
              onChange={() => onModeChange("factor")}
            />
            {label("Factor", "ਗੁਣਨਖੰਡ ਕਰੋ")}
          </label>
        </div>
      </fieldset>
      {mode === "multiply" ? <MultiplyBinomialsTool /> : <FactorTool />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Quadratics (`rt`, `lt`, `ct`)                                       */
/* ------------------------------------------------------------------ */

/** `lt` — completing-the-square steps. */
function completeSquareSteps(
  equationTex: string,
  square: NonNullable<ReturnType<typeof completeSquare>>,
  rootsTex: string,
): WorkedStep[] {
  const signedTerm = (value: Fraction, variable = ""): string => {
    if (value.numerator === 0) return "";
    const abs = { ...value, numerator: Math.abs(value.numerator) };
    const shown = variable && abs.numerator === abs.denominator ? "" : formatFractionTex(abs);
    return (value.numerator < 0 ? "-" : "+") + shown + variable;
  };
  const left = "x^2" + signedTerm(square.linear, "x");
  const constant = formatFractionTex(square.oppositeConstant);
  const shifted = "x" + signedTerm(square.shift);
  const added = formatFractionTex(square.added);
  const right = formatFractionTex(square.right);
  const steps: WorkedStep[] = [
    workedStep(
      equationTex + "=0",
      "Start with the quadratic equation in standard form.",
      "ਮਿਆਰੀ ਦੋਘਾਤੀ ਸਮੀਕਰਨ ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ।",
    ),
    workedStep(
      left + "=" + constant,
      "Divide every term by a, then move the constant to the right.",
      "ਹਰ ਪਦ ਨੂੰ a ਨਾਲ ਭਾਗ ਦਿਓ, ਫਿਰ ਅਚਲ ਮੁੱਲ ਸੱਜੇ ਪਾਸੇ ਲਿਜਾਓ।",
    ),
    workedStep(
      left + "+" + added + "=" + constant + "+" + added,
      "Square half the new x coefficient. Add that amount to both sides to preserve equality.",
      "x ਦੇ ਨਵੇਂ ਗੁਣਾਂਕ ਦੇ ਅੱਧੇ ਦਾ ਵਰਗ ਕਰੋ। ਬਰਾਬਰੀ ਬਣਾਈ ਰੱਖਣ ਲਈ ਇਹੀ ਮਾਤਰਾ ਦੋਵੇਂ ਪਾਸੇ ਜੋੜੋ।",
    ),
    workedStep(
      String.raw`\left(${shifted}\right)^2=${right}`,
      "Write the left side as one perfect square and simplify the right side.",
      "ਖੱਬੇ ਪਾਸੇ ਨੂੰ ਇੱਕ ਪੂਰਨ ਵਰਗ ਵਜੋਂ ਲਿਖੋ ਅਤੇ ਸੱਜਾ ਪਾਸਾ ਸਰਲ ਕਰੋ।",
    ),
  ];
  if (rootsTex) {
    steps.push(
      workedStep(
        shifted +
          (square.right.numerator === 0 ? "=0" : String.raw`=\pm\sqrt{${right}}`),
        "Take both signs of the square root. They give one value when the right side is zero.",
        "ਵਰਗਮੂਲ ਦੇ ਦੋਵੇਂ ਚਿੰਨ੍ਹ ਲਵੋ। ਸੱਜੇ ਪਾਸੇ ਸਿਫ਼ਰ ਹੋਵੇ ਤਾਂ ਇੱਕੋ ਮੁੱਲ ਮਿਲਦਾ ਹੈ।",
      ),
      workedStep(
        rootsTex,
        "Undo the shift to isolate x and simplify each real solution.",
        "x ਨੂੰ ਇਕੱਲਾ ਕਰਨ ਲਈ ਜੋੜਿਆ ਮੁੱਲ ਹਟਾਓ ਅਤੇ ਹਰ ਵਾਸਤਵਿਕ ਹੱਲ ਸਰਲ ਕਰੋ।",
      ),
    );
  } else {
    steps.push(
      workedStep(
        right + "<0",
        "A square of a real number is never negative, so there are no real solutions.",
        "ਵਾਸਤਵਿਕ ਸੰਖਿਆ ਦਾ ਵਰਗ ਕਦੇ ਰਿਣਾਤਮਕ ਨਹੀਂ ਹੁੰਦਾ, ਇਸ ਲਈ ਕੋਈ ਵਾਸਤਵਿਕ ਹੱਲ ਨਹੀਂ ਹੈ।",
      ),
    );
  }
  return steps;
}

function QuadraticSolution({
  coefficients,
  solution,
  method,
}: {
  coefficients: [number, number, number];
  solution: NonNullable<ReturnType<typeof solveQuadratic>>;
  method: "formula" | "square";
}) {
  const label = useLabel();
  const [a, b, c] = coefficients;
  const { discriminant, roots, vertex } = solution;
  const equationTex = formatPolynomialTex(coefficients);
  const rootsTex = roots.map(({ tex }) => "x=" + tex).join(",\\quad ");
  const countText =
    roots.length === 2
      ? label("Two distinct real roots", "ਦੋ ਵੱਖਰੇ ਵਾਸਤਵਿਕ ਮੂਲ")
      : roots.length === 1
        ? label("One repeated real root", "ਇੱਕ ਦੁਹਰਾਇਆ ਵਾਸਤਵਿਕ ਮੂਲ")
        : label("No real roots", "ਕੋਈ ਵਾਸਤਵਿਕ ਮੂਲ ਨਹੀਂ");
  const formulaSteps: WorkedStep[] = [
    workedStep(
      equationTex + "=0",
      "Identify a, b and c from the equation in standard form.",
      "ਮਿਆਰੀ ਰੂਪ ਦੇ ਸਮੀਕਰਨ ਤੋਂ a, b ਅਤੇ c ਪਛਾਣੋ।",
    ),
    workedStep(
      `D=b^2-4ac=(${b})^2-4(${a})(${c})=${discriminant}`,
      "Calculate the discriminant. Its sign determines how many real roots there are.",
      "Discriminant ਕੱਢੋ। ਉਸ ਦਾ ਚਿੰਨ੍ਹ ਦੱਸਦਾ ਹੈ ਕਿ ਕਿੰਨੇ ਵਾਸਤਵਿਕ ਮੂਲ ਹਨ।",
    ),
  ];
  if (roots.length) {
    formulaSteps.push(
      workedStep(
        String.raw`x=\frac{-b\pm\sqrt{D}}{2a}=\frac{-(${b})\pm\sqrt{${discriminant}}}{2(${a})}`,
        "Substitute the coefficients and the discriminant into the quadratic formula.",
        "ਦੋਘਾਤੀ ਸੂਤਰ ਵਿੱਚ ਗੁਣਾਂਕ ਅਤੇ Discriminant ਰੱਖੋ।",
      ),
      workedStep(rootsTex, "Simplify the square root and reduce the expressions.", "ਵਰਗਮੂਲ ਸੌਖਾ ਕਰੋ ਅਤੇ Expressions ਸਰਲ ਕਰੋ।"),
    );
  } else {
    formulaSteps.push(
      workedStep(
        `D=${discriminant}<0`,
        "A real square cannot be negative. There is no real value for the square root in the formula.",
        "ਵਾਸਤਵਿਕ ਸੰਖਿਆ ਦਾ ਵਰਗ ਰਿਣਾਤਮਕ ਨਹੀਂ ਹੋ ਸਕਦਾ। ਸੂਤਰ ਵਿੱਚ ਇਸ ਵਰਗਮੂਲ ਦਾ ਕੋਈ ਵਾਸਤਵਿਕ ਮੁੱਲ ਨਹੀਂ ਹੈ।",
      ),
    );
  }
  const square = method === "square" ? completeSquare(coefficients) : null;
  const steps = square ? completeSquareSteps(equationTex, square, rootsTex) : formulaSteps;
  return (
    <>
      <p className="equation-result linear-result">
        <output data-testid="quadratic-root-count" aria-live="polite">
          {countText}
        </output>
      </p>
      {roots.length > 0 && <Equation value={rootsTex} />}
      <figure className="diagram-panel">
        <Equation value={"y=" + equationTex} />
        <QuadraticGraph coefficients={coefficients} />
        <figcaption>
          {label("Vertex", "ਸਿਖਰ")} ({formatFractionPlain(vertex.x)}, {formatFractionPlain(vertex.y)}).{" "}
          {label(
            "Real roots are the x-values where the curve meets the horizontal axis. The markers overlap at a repeated root.",
            "ਵਾਸਤਵਿਕ ਮੂਲ ਉਹ x ਮੁੱਲ ਹਨ ਜਿੱਥੇ ਵਕਰ ਲੇਟਵੇਂ ਧੁਰੇ ਨੂੰ ਮਿਲਦਾ ਹੈ। ਦੁਹਰਾਏ ਮੂਲ ਉੱਤੇ ਦੋਵੇਂ ਨਿਸ਼ਾਨ ਇੱਕੋ ਥਾਂ ਹਨ।",
          )}
        </figcaption>
      </figure>
      <WorkedSteps steps={steps} />
    </>
  );
}

function QuadraticsTool({
  method,
  onMethodChange,
}: {
  method: "formula" | "square";
  onMethodChange: (method: "formula" | "square") => void;
}) {
  const label = useLabel();
  const defaults = method === "square" ? QUADRATIC_SQUARE_DEFAULTS : QUADRATIC_FORMULA_DEFAULTS;
  const [aText, setAText] = useState(String(defaults[0]));
  const [bText, setBText] = useState(String(defaults[1]));
  const [cText, setCText] = useState(String(defaults[2]));
  const coefficients: [number, number, number] = [
    parseInput(aText),
    parseInput(bText),
    parseInput(cText),
  ];
  const [a, b, c] = coefficients;
  const solution = solveQuadratic(coefficients);
  const inRange = (v: number) => isInRange(v, -BINOMIAL_LIMIT, BINOMIAL_LIMIT);
  return (
    <>
      <h2 className="lab-module-title">{label("Solve a quadratic equation", "ਦੋਘਾਤੀ ਸਮੀਕਰਨ ਹੱਲ ਕਰੋ")}</h2>
      <p className="muted">
        {label(
          "Change the coefficients of ax² + bx + c = 0 to explore its real roots.",
          "ਵਾਸਤਵਿਕ ਮੂਲ ਵੇਖਣ ਲਈ ax² + bx + c = 0 ਦੇ ਗੁਣਾਂਕ ਬਦਲੋ।",
        )}
      </p>
      <fieldset className="coefficient-fields polynomial-operation">
        <legend>{label("Solution method", "ਹੱਲ ਦਾ ਢੰਗ")}</legend>
        <div className="button-row">
          <label>
            <input
              type="radio"
              name="quadratic-method"
              checked={method === "formula"}
              onChange={() => onMethodChange("formula")}
            />
            {label("Quadratic formula", "ਦੋਘਾਤੀ ਸੂਤਰ")}
          </label>
          <label>
            <input
              type="radio"
              name="quadratic-method"
              checked={method === "square"}
              onChange={() => onMethodChange("square")}
            />
            {label("Complete the square", "ਵਰਗ ਪੂਰਾ ਕਰੋ")}
          </label>
        </div>
      </fieldset>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Coefficient a", "ਗੁਣਾਂਕ a")}
          value={aText}
          min={-BINOMIAL_LIMIT}
          max={BINOMIAL_LIMIT}
          invalid={a === 0 || !inRange(a)}
          setValue={setAText}
        />
        <NumberField
          label={label("Coefficient b", "ਗੁਣਾਂਕ b")}
          value={bText}
          min={-BINOMIAL_LIMIT}
          max={BINOMIAL_LIMIT}
          invalid={!inRange(b)}
          setValue={setBText}
        />
        <NumberField
          label={label("Constant c", "ਅਚਲ ਮੁੱਲ c")}
          value={cText}
          min={-BINOMIAL_LIMIT}
          max={BINOMIAL_LIMIT}
          invalid={!inRange(c)}
          setValue={setCText}
        />
      </div>
      {solution ? (
        <QuadraticSolution
          key={[method, ...coefficients].join(":")}
          coefficients={coefficients}
          solution={solution}
          method={method}
        />
      ) : (
        <p role="status" className="algebra-validation">
          {label(
            "Use integers from −10 to 10 and a nonzero a.",
            "−10 ਤੋਂ 10 ਤੱਕ Integers ਅਤੇ ਸਿਫ਼ਰ ਤੋਂ ਵੱਖਰਾ a ਵਰਤੋ।",
          )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Exponential and logarithmic functions (`dt`, `ut`, `mt`)            */
/* ------------------------------------------------------------------ */

function InverseFunctionsTool({
  mode,
  onModeChange,
}: {
  mode: "exponential" | "logarithm";
  onModeChange: (mode: "exponential" | "logarithm") => void;
}) {
  const label = useLabel();
  const [base, setBase] = useState<number>(2);
  const [exponentText, setExponentText] = useState("3");
  const [logText, setLogText] = useState("8");
  const exponent = parseInput(exponentText);
  const logInput = parseInput(logText);
  const power = exponentialValue(base, exponent);
  const log = logarithmValue(base, logInput);
  const isExponential = mode === "exponential";
  const shownExponent = isExponential ? exponent : log?.exponent;
  const shownPositive = isExponential
    ? power
      ? power.numerator / power.denominator
      : null
    : logInput;
  const baseTex = base === 0.5 ? "\\left(\\frac{1}{2}\\right)" : String(base);
  const baseLog = base === 0.5 ? "1/2" : String(base);
  const logValue = log ? Number(log.exponent.toFixed(6)) : 0;
  const logRelation = log?.exact ? "=" : "\\approx ";
  return (
    <>
      <h2 className="lab-module-title">
        {label("Explore exponential and logarithmic functions", "ਘਾਤੀ ਅਤੇ ਲਘੂਗਣਕੀ Functions ਅਜ਼ਮਾਓ")}
      </h2>
      <fieldset className="coefficient-fields polynomial-operation">
        <legend>{label("Function", "Function")}</legend>
        <div className="button-row">
          <label>
            <input
              type="radio"
              name="inverse-mode"
              checked={isExponential}
              onChange={() => onModeChange("exponential")}
            />
            {label("Exponential", "ਘਾਤੀ")}
          </label>
          <label>
            <input
              type="radio"
              name="inverse-mode"
              checked={!isExponential}
              onChange={() => onModeChange("logarithm")}
            />
            {label("Logarithm", "ਲਘੂਗਣਕ")}
          </label>
        </div>
      </fieldset>
      <div className="operands algebra-operands">
        <label className="field">
          {label("Base", "ਅਧਾਰ")}
          <select
            value={base}
            onChange={(event) => {
              const found = EXP_LOG_BASES.find(
                (candidate) => String(candidate) === event.currentTarget.value,
              );
              if (found !== undefined) setBase(found);
            }}
          >
            {EXP_LOG_BASES.map((candidate) => (
              <option key={candidate} value={candidate}>
                {candidate === 0.5 ? "1/2" : candidate}
              </option>
            ))}
          </select>
        </label>
        {isExponential ? (
          <NumberField
            label={label("Exponent", "ਘਾਤ")}
            value={exponentText}
            min={-EXP_LOG_EXPONENT_LIMIT}
            max={EXP_LOG_EXPONENT_LIMIT}
            invalid={!power}
            setValue={setExponentText}
          />
        ) : (
          <label className="field">
            {label("Logarithm input", "ਲਘੂਗਣਕ ਦਾ Input")}
            <input
              type="number"
              inputMode="decimal"
              min={EXP_LOG_RANGE.minimum}
              max={EXP_LOG_RANGE.maximum}
              step="any"
              value={logText}
              aria-invalid={!log}
              onChange={(event) => setLogText(event.currentTarget.value)}
            />
          </label>
        )}
      </div>
      <p className="muted">
        {isExponential
          ? label(
              "Enter an integer exponent from −4 to 4. Negative exponents give reciprocals.",
              "−4 ਤੋਂ 4 ਤੱਕ ਪੂਰਨ ਘਾਤ ਲਿਖੋ। ਰਿਣਾਤਮਕ ਘਾਤਾਂ ਉਲਟ ਭਿੰਨਾਂ ਦਿੰਦੀਆਂ ਹਨ।",
            )
          : label(
              "The logarithm asks which exponent produces the input. The lab accepts 0.00390625 to 256.",
              "ਲਘੂਗਣਕ ਪੁੱਛਦਾ ਹੈ ਕਿ ਕਿਹੜੀ ਘਾਤ Input ਬਣਾਉਂਦੀ ਹੈ। ਲੈਬ 0.00390625 ਤੋਂ 256 ਤੱਕ ਮੁੱਲ ਲੈਂਦੀ ਹੈ।",
            )}
      </p>
      {!isExponential && !log && (
        <p role="status" className="algebra-validation">
          {label(
            "Enter a number from 0.00390625 to 256.",
            "0.00390625 ਤੋਂ 256 ਤੱਕ ਸੰਖਿਆ ਲਿਖੋ।",
          )}
        </p>
      )}
      {shownExponent !== undefined && shownPositive !== null && (
        <>
          <p className="equation-result linear-result">
            {label("Result", "ਨਤੀਜਾ")}{" "}
            <output data-testid="inverse-function-value" aria-live="polite">
              {isExponential && power
                ? formatFractionPlain(power)
                : (log?.exact ? "" : "≈ ") + formatMinus(logValue)}
            </output>
          </p>
          {isExponential && power ? (
            <>
              <Equation
                value={`${baseTex}^{${exponent}}=${formatFractionTex(power)}\\quad\\Longleftrightarrow\\quad\\log_{${baseLog}}\\left(${formatFractionTex(power)}\\right)=${exponent}`}
              />
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  setLogText(String(shownPositive));
                  onModeChange("logarithm");
                }}
              >
                {label("Use the result as the log input", "ਨਤੀਜੇ ਨੂੰ ਲਘੂਗਣਕ ਦਾ Input ਬਣਾਓ")}
              </button>
            </>
          ) : (
            <Equation
              value={`\\log_{${baseLog}}\\left(${logInput}\\right)${logRelation}${logValue}`}
            />
          )}
          <figure className="diagram-panel">
            <Equation value={isExponential ? `y=${baseTex}^x` : `y=\\log_{${baseLog}}(x)`} />
            <ExpLogGraph
              base={base}
              mode={mode}
              exponent={shownExponent}
              positive={shownPositive}
            />
            <figcaption>
              {isExponential
                ? label(
                    "At x = 0 the output is 1. The curve stays above the horizontal axis.",
                    "x = 0 ਉੱਤੇ Output 1 ਹੈ। ਵਕਰ ਲੇਟਵੇਂ ਧੁਰੇ ਤੋਂ ਉੱਪਰ ਰਹਿੰਦਾ ਹੈ।",
                  )
                : label(
                    "At x = 1 the output is 0. The curve stays to the right of the vertical axis.",
                    "x = 1 ਉੱਤੇ Output 0 ਹੈ। ਵਕਰ ਖੜ੍ਹੇ ਧੁਰੇ ਦੇ ਸੱਜੇ ਪਾਸੇ ਰਹਿੰਦਾ ਹੈ।",
                  )}
            </figcaption>
          </figure>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Rates (`ht`, `pt`)                                                  */
/* ------------------------------------------------------------------ */

function RatesTool({
  mode,
  onModeChange,
}: {
  mode: "unit" | "proportion";
  onModeChange: (mode: "unit" | "proportion") => void;
}) {
  const label = useLabel();
  return (
    <>
      <label className="field inline-field number-operation-picker">
        {label("Rates operation", "ਦਰ ਦੀ ਕਿਰਿਆ")}
        <select
          value={mode}
          onChange={(event) =>
            onModeChange(event.currentTarget.value === "proportion" ? "proportion" : "unit")
          }
        >
          <option value="unit">{label("Unit rate", "ਪ੍ਰਤੀ ਇਕਾਈ ਦਰ")}</option>
          <option value="proportion">{label("Proportion", "ਸਮਾਨੁਪਾਤ")}</option>
        </select>
      </label>
      <RateCalculator mode={mode} key={mode} />
    </>
  );
}

function RateCalculator({ mode }: { mode: "unit" | "proportion" }) {
  const label = useLabel();
  const isUnit = mode === "unit";
  const [firstText, setFirstText] = useState(isUnit ? "18" : "6");
  const [secondText, setSecondText] = useState("4");
  const [targetText, setTargetText] = useState("10");
  const first = parseInput(firstText);
  const second = parseInput(secondText);
  const target = isUnit ? 1 : parseInput(targetText);
  const model = isUnit
    ? fractionToDecimalChecked(first, second)
    : scaledFractionToDecimal(first, second, target);
  return (
    <>
      <h2 className="lab-module-title">
        {isUnit
          ? label("Find the cost per notebook", "ਪ੍ਰਤੀ ਕਾਪੀ ਕੀਮਤ ਲੱਭੋ")
          : label("Scale a recipe", "ਵਿਅੰਜਨ ਦੀ ਮਾਤਰਾ ਬਦਲੋ")}
      </h2>
      <p className="muted">
        {isUnit
          ? label(
              "Divide the cost by the number of notebooks.",
              "ਕੀਮਤ ਨੂੰ ਕਾਪੀਆਂ ਦੀ ਗਿਣਤੀ ਨਾਲ ਭਾਗ ਦਿਓ।",
            )
          : label(
              "Keep cups per batch fixed as you change the number of batches.",
              "ਬੈਚਾਂ ਦੀ ਗਿਣਤੀ ਬਦਲੋ ਅਤੇ ਪ੍ਰਤੀ ਬੈਚ ਕੱਪ ਉਹੀ ਰੱਖੋ।",
            )}
      </p>
      <div className="operands algebra-operands">
        <NumberField
          label={
            isUnit
              ? label("Total cost (rupees)", "ਕੁੱਲ ਕੀਮਤ (ਰੁਪਏ)")
              : label("Original cups", "ਮੂਲ ਕੱਪ")
          }
          value={firstText}
          min={0}
          max={RATES_LIMIT}
          invalid={!isInRange(first, 0, RATES_LIMIT)}
          setValue={setFirstText}
        />
        <NumberField
          label={
            isUnit
              ? label("Notebook count", "ਕਾਪੀਆਂ ਦੀ ਗਿਣਤੀ")
              : label("Original batches", "ਮੂਲ ਬੈਚ")
          }
          value={secondText}
          min={1}
          max={RATES_LIMIT}
          invalid={!isInRange(second, 1, RATES_LIMIT)}
          setValue={setSecondText}
        />
        {!isUnit && (
          <NumberField
            label={label("Target batches", "ਚਾਹੀਦੇ ਬੈਚ")}
            value={targetText}
            min={1}
            max={RATES_LIMIT}
            invalid={!isInRange(target, 1, RATES_LIMIT)}
            setValue={setTargetText}
          />
        )}
      </div>
      {model ? (
        <>
          <p className="equation-result">
            {isUnit
              ? label("Rupees per notebook", "ਰੁਪਏ ਪ੍ਰਤੀ ਕਾਪੀ")
              : label("Cups of flour", "ਆਟੇ ਦੇ ਕੱਪ")}{" "}
            <output data-testid="rate-result" aria-live="polite">
              {decimalOrFraction(model)}
            </output>
          </p>
          <figure className="diagram-panel">
            <RateTable mode={mode} quantity={first} units={second} target={target} />
            <Equation
              value={String.raw`\frac{${first}}{${second}}${isUnit ? "" : String.raw`\times ${target}`}=${formatFractionTex(model)}${model.denominator === 1 ? "" : (model.exact ? "=" : String.raw`\approx`) + model.decimal}`}
            />
            <TruncationNote exact={model.exact} />
          </figure>
        </>
      ) : (
        <p role="status" className="algebra-validation">
          {label(
            `Use whole amounts through ${RATES_LIMIT}. Counts of notebooks or batches must be at least 1.`,
            `${RATES_LIMIT} ਤੱਕ ਪੂਰਨ ਮਾਤਰਾਵਾਂ ਵਰਤੋ। ਕਾਪੀਆਂ ਜਾਂ ਬੈਚਾਂ ਦੀ ਗਿਣਤੀ ਘੱਟੋ-ਘੱਟ 1 ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ।`,
          )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Percentage (`xt`, `gt`)                                             */
/* ------------------------------------------------------------------ */

function PercentageTool() {
  const label = useLabel();
  const [rateText, setRateText] = useState("15");
  const [wholeText, setWholeText] = useState("80");
  const rate = parseInput(rateText);
  const whole = parseInput(wholeText);
  const { maxRate, maxWhole } = PERCENTAGE_LIMITS;
  const result = percentageAmount(rate, whole);
  return (
    <>
      <h2 className="lab-module-title">{label("Percentage of a whole", "ਪੂਰੀ ਮਾਤਰਾ ਦਾ ਪ੍ਰਤੀਸ਼ਤ")}</h2>
      <p className="muted">
        {label(
          `Choose a whole-number percentage from 0 to ${maxRate} and a whole amount from 0 to ${maxWhole}.`,
          `0 ਤੋਂ ${maxRate} ਤੱਕ ਪੂਰਨ ਪ੍ਰਤੀਸ਼ਤ ਅਤੇ 0 ਤੋਂ ${maxWhole} ਤੱਕ ਪੂਰੀ ਮਾਤਰਾ ਚੁਣੋ।`,
        )}
      </p>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Percentage", "ਪ੍ਰਤੀਸ਼ਤ")}
          value={rateText}
          min={0}
          max={maxRate}
          invalid={!isInRange(rate, 0, maxRate)}
          setValue={setRateText}
        />
        <NumberField
          label={label("Whole amount", "ਪੂਰੀ ਮਾਤਰਾ")}
          value={wholeText}
          min={0}
          max={maxWhole}
          invalid={!isInRange(whole, 0, maxWhole)}
          setValue={setWholeText}
        />
        {result !== null && (
          <div className="lab-result">
            <span>{label("Percentage amount", "ਪ੍ਰਤੀਸ਼ਤ ਵਾਲੀ ਮਾਤਰਾ")}</span>
            <output data-testid="percentage-amount" aria-live="polite">
              {result}
            </output>
          </div>
        )}
      </div>
      {result !== null ? (
        <figure className="diagram-panel">
          <PercentageGrid rate={rate} />
          <Equation value={String.raw`\frac{${rate}}{100}\times${whole}=${result}`} />
          <figcaption>
            {label(
              "The grid shows the share out of 100. Multiply that share by the whole to find the amount.",
              "Grid 100 ਵਿੱਚੋਂ ਹਿੱਸਾ ਦਿਖਾਉਂਦਾ ਹੈ। ਮਾਤਰਾ ਲੱਭਣ ਲਈ ਉਸ ਹਿੱਸੇ ਨੂੰ ਪੂਰੀ ਮਾਤਰਾ ਨਾਲ ਗੁਣਾ ਕਰੋ।",
            )}
          </figcaption>
        </figure>
      ) : (
        <p role="status" className="algebra-validation">
          {label(
            `Enter a whole-number percentage from 0 to ${maxRate} and a whole amount from 0 to ${maxWhole}.`,
            `0 ਤੋਂ ${maxRate} ਤੱਕ ਪੂਰਨ ਪ੍ਰਤੀਸ਼ਤ ਅਤੇ 0 ਤੋਂ ${maxWhole} ਤੱਕ ਪੂਰੀ ਮਾਤਰਾ ਦਿਓ।`,
          )}
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Ratio (`ft`, `bt`)                                                  */
/* ------------------------------------------------------------------ */

function RatioTool() {
  const label = useLabel();
  const [firstText, setFirstText] = useState("8");
  const [secondText, setSecondText] = useState("12");
  const [scaleText, setScaleText] = useState("2");
  const first = parseInput(firstText);
  const second = parseInput(secondText);
  const scale = parseInput(scaleText);
  const { maxTerm, maxMultiplier } = RATIO_LIMITS;
  const model = ratioModel(first, second, scale);
  return (
    <>
      <h2 className="lab-module-title">{label("Compare equivalent ratios", "ਬਰਾਬਰ Ratios ਦੀ ਤੁਲਨਾ ਕਰੋ")}</h2>
      <p className="muted">
        {label(
          `Choose 1 to ${maxTerm} parts of each color and a scale factor from 1 to ${maxMultiplier}.`,
          `ਹਰ ਰੰਗ ਦੇ 1 ਤੋਂ ${maxTerm} ਹਿੱਸੇ ਅਤੇ 1 ਤੋਂ ${maxMultiplier} ਤੱਕ ਗੁਣਕ ਚੁਣੋ।`,
        )}
      </p>
      <div className="operands algebra-operands">
        <NumberField
          label={label("Red parts", "ਲਾਲ ਹਿੱਸੇ")}
          value={firstText}
          min={1}
          max={maxTerm}
          invalid={!isInRange(first, 1, maxTerm)}
          setValue={setFirstText}
        />
        <NumberField
          label={label("Blue parts", "ਨੀਲੇ ਹਿੱਸੇ")}
          value={secondText}
          min={1}
          max={maxTerm}
          invalid={!isInRange(second, 1, maxTerm)}
          setValue={setSecondText}
        />
        <NumberField
          label={label("Scale factor", "ਗੁਣਕ")}
          value={scaleText}
          min={1}
          max={maxMultiplier}
          invalid={!isInRange(scale, 1, maxMultiplier)}
          setValue={setScaleText}
        />
      </div>
      {model ? (
        <>
          <div className="ratio-results">
            <div className="lab-result">
              <span>{label("Simplest ratio", "ਸਰਲ Ratio")}</span>
              <output data-testid="simplified-ratio" aria-live="polite">
                {model.firstReduced}:{model.secondReduced}
              </output>
            </div>
            <div className="lab-result">
              <span>{label("Scaled ratio", "ਗੁਣਾ ਕੀਤਾ Ratio")}</span>
              <output data-testid="scaled-ratio" aria-live="polite">
                {model.firstScaled}:{model.secondScaled}
              </output>
            </div>
          </div>
          <figure className="diagram-panel ratio-panel">
            <div>
              <b>{label("Given ratio", "ਦਿੱਤਾ Ratio")}</b>
              <RatioStrip first={first} second={second} />
            </div>
            <div>
              <b>
                {label(
                  `Both divided by ${model.divisor}`,
                  `ਦੋਹਾਂ ਨੂੰ ${model.divisor} ਨਾਲ ਭਾਗ`,
                )}
              </b>
              <RatioStrip first={model.firstReduced} second={model.secondReduced} />
            </div>
            <div>
              <b>
                {label(`Both multiplied by ${scale}`, `ਦੋਹਾਂ ਨੂੰ ${scale} ਨਾਲ ਗੁਣਾ`)}
              </b>
              <RatioStrip first={model.firstScaled} second={model.secondScaled} />
            </div>
            <figcaption>
              {label(
                "The counts change. Every strip shows the same split of red and blue.",
                "ਗਿਣਤੀਆਂ ਬਦਲਦੀਆਂ ਹਨ। ਹਰ ਪੱਟੀ ਲਾਲ ਅਤੇ ਨੀਲੇ ਦੀ ਉਹੀ ਵੰਡ ਦਿਖਾਉਂਦੀ ਹੈ।",
              )}
            </figcaption>
          </figure>
        </>
      ) : (
        <p role="status" className="algebra-validation">
          {label(
            `Enter 1 to ${maxTerm} parts per color and a whole-number scale factor from 1 to ${maxMultiplier}.`,
            `ਹਰ ਰੰਗ ਦੇ 1 ਤੋਂ ${maxTerm} ਹਿੱਸੇ ਅਤੇ 1 ਤੋਂ ${maxMultiplier} ਤੱਕ ਪੂਰਨ ਗੁਣਕ ਦਿਓ।`,
          )}
        </p>
      )}
    </>
  );
}
/* ------------------------------------------------------------------ */
/* Graph Lab (`Gr`)                                                    */
/* ------------------------------------------------------------------ */

const GRAPH_PRESETS = ["x^2", "2*x+1", "sin(x)", "cos(x)", "x^3-3*x", "1/x", "2^x"];
const GRAPH_WIDTH = 600;
const GRAPH_HEIGHT = 360;
const GRAPH_MARGIN = { left: 56, right: 18, top: 30, bottom: 42 };

function GraphLab() {
  const label = useLabel();
  const [text, setText] = useState("x^2");
  const [xRange, setXRange] = useState(10);
  const parsed = useMemo(() => parseGraphFunction(text), [text]);
  const { fn, error } = parsed as {
    fn?: (x: number) => number;
    error?: GraphErrorCode;
  };
  // P1-5: four distinct EN/PA strings, looked up by the parser's error code.
  const errorMessage = error ? GRAPH_ERROR_MESSAGES[error] : null;
  const points = useMemo(() => {
    if (!fn) return null;
    const scan: number[] = [];
    for (let i = 0; i <= 240; i++) {
      const x = -xRange + (2 * xRange * i) / 240;
      const y = fn(x);
      if (Number.isFinite(y)) scan.push(y);
    }
    if (scan.length === 0) return null;
    let min = Math.min(...scan);
    let max = Math.max(...scan);
    min = Math.max(min, -60);
    max = Math.min(max, 60);
    if (max - min < 1) {
      const mid = (min + max) / 2;
      min = mid - 0.5;
      max = mid + 0.5;
    }
    // Restored from the original v4 Graphing tool: 12% of the y-range
    // as padding above and below, so the integer grid and tick labels
    // do not collapse when min/max barely miss integers (sin(x) has
    // min/max ≈ ±0.9999, which without padding gives only the y=0 line
    // and zero y tick labels — proven by test-graphlab-render.mjs).
    const pad = (max - min) * 0.12;
    min = Math.max(-60, min - pad);
    max = Math.min(60, max + pad);
    const innerWidth = GRAPH_WIDTH - GRAPH_MARGIN.left - GRAPH_MARGIN.right;
    const innerHeight = GRAPH_HEIGHT - GRAPH_MARGIN.top - GRAPH_MARGIN.bottom;
    const toX = (x: number) => GRAPH_MARGIN.left + ((x + xRange) / (2 * xRange)) * innerWidth;
    const toY = (y: number) => GRAPH_MARGIN.top + ((max - y) / (max - min)) * innerHeight;
    const path: string[] = [];
    let started = false;
    for (let i = 0; i <= 320; i++) {
      const x = -xRange + (2 * xRange * i) / 320;
      const y = fn(x);
      if (!Number.isFinite(y) || y < -60 || y > 60) {
        started = false;
        continue;
      }
      path.push(`${started ? "L" : "M"}${toX(x).toFixed(1)},${toY(y).toFixed(1)}`);
      started = true;
    }
    return { min, max, path: path.join(" "), toX, toY };
  }, [fn, xRange]);
  const tableValues = useMemo(() => {
    if (!fn) return null;
    return [-2, -1, 0, 1, 2].map((x) => ({ x, y: fn(x) }));
  }, [fn]);
  // Stepped tick labels, restored from the original v4 Graphing tool
  // (~/workspace/your_files/pymath-v4/graphlab.js): the largest step
  // that keeps the label count small (<= 8 y-labels, <= 12 x-labels).
  const yStep = points
    ? ([1, 2, 5, 10, 20, 25, 50, 100].find((s) => (points.max - points.min) / s <= 8) ?? 100)
    : 100;
  const xStep = [1, 2, 5, 10, 20].find((s) => (2 * xRange) / s <= 12) ?? 20;
  const xIntegers = Array.from({ length: 2 * xRange + 1 }, (_, i) => i - xRange);
  const yIntegers = points
    ? Array.from(
        { length: Math.floor(points.max) - Math.ceil(points.min) + 1 },
        (_, i) => i + Math.ceil(points.min),
      )
    : [];
  return (
    <>
      <h2 className="lab-module-title">{label("Graph a function", "Function ਦਾ Graph ਬਣਾਓ")}</h2>
      <p className="muted">
        {label(
          "Type a function of x. Use 2*x, not 2x, and the named functions sin cos tan sqrt abs exp ln log.",
          "x ਦਾ Function ਲਿਖੋ। 2x ਦੀ ਥਾਂ 2*x ਵਰਤੋ, ਅਤੇ sin cos tan sqrt abs exp ln log ਨਾਮ ਵਾਲੇ Function ਵਰਤੋ।",
        )}
      </p>
      <label className="field">
        {label("Function", "Function")}
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          placeholder="x^2"
          aria-label={label("Function of x", "x ਦਾ Function")}
        />
      </label>
      <div className="button-row" role="group" aria-label={label("Example functions", "ਉਦਾਹਰਨ Function")}>
        {GRAPH_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className="button secondary"
            onClick={() => setText(preset)}
          >
            {preset}
          </button>
        ))}
      </div>
      <label className="field inline-field">
        {label("X range", "X ਦੀ ਸੀਮਾ")}
        <select value={xRange} onChange={(event) => setXRange(Number(event.currentTarget.value))}>
          {[5, 10, 20].map((range) => (
            <option key={range} value={range}>
              ±{range}
            </option>
          ))}
        </select>
      </label>
      {errorMessage ? (
        <p role="alert" className="algebra-validation">
          {label(errorMessage.en, errorMessage.pa)}
        </p>
      ) : points ? (
        <>
          <figure className="diagram-panel">
            <svg
              viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
              className="coordinate-graph"
              role="img"
              aria-label={label("Graph of the entered function", "ਲਿਖੇ Function ਦਾ Graph")}
            >
              {xIntegers.map((x) => (
                <g key={x} className={x === 0 ? "graph-axes" : "graph-grid-lines"}>
                  <line x1={points.toX(x)} x2={points.toX(x)} y1={GRAPH_MARGIN.top} y2={GRAPH_HEIGHT - GRAPH_MARGIN.bottom} />
                  {x !== 0 && x % xStep === 0 && (
                    <text x={points.toX(x)} y={GRAPH_HEIGHT - GRAPH_MARGIN.bottom + 16} textAnchor="middle">
                      {x}
                    </text>
                  )}
                </g>
              ))}
              {yIntegers.map((y) => (
                <g key={y} className={y === 0 ? "graph-axes" : "graph-grid-lines"}>
                  <line x1={GRAPH_MARGIN.left} x2={GRAPH_WIDTH - GRAPH_MARGIN.right} y1={points.toY(y)} y2={points.toY(y)} />
                  {y !== 0 && y % yStep === 0 && (
                    <text x={GRAPH_MARGIN.left - 6} y={points.toY(y) + 4} textAnchor="end">
                      {y}
                    </text>
                  )}
                </g>
              ))}
              <path d={points.path} className="graph-function" fill="none" />
              {tableValues &&
                tableValues
                  .filter(({ y }) => Number.isFinite(y) && y >= points.min && y <= points.max)
                  .map(({ x, y }) => (
                    <circle key={x} className="graph-selected" cx={points.toX(x)} cy={points.toY(y)} r={5} />
                  ))}
              <text className="axis-label" x={GRAPH_WIDTH - GRAPH_MARGIN.right + 8} y={points.toY(0) + 3}>
                x
              </text>
              <text className="axis-label" x={points.toX(0)} y={GRAPH_MARGIN.top - 10} textAnchor="middle">
                y
              </text>
            </svg>
            <figcaption>
              {label(
                `Showing x from −${xRange} to ${xRange} and y from ${points.min} to ${points.max}.`,
                `x −${xRange} ਤੋਂ ${xRange} ਅਤੇ y ${points.min} ਤੋਂ ${points.max} ਤੱਕ ਦਿਖਾਇਆ ਗਿਆ ਹੈ।`,
              )}
            </figcaption>
          </figure>
          {tableValues && (
            <table className="values-table">
              <thead>
                <tr>
                  <th>x</th>
                  <th>y</th>
                </tr>
              </thead>
              <tbody>
                {tableValues.map(({ x, y }) => (
                  <tr key={x}>
                    <td>{x}</td>
                    <td>{Number.isFinite(y) ? y.toFixed(2) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      ) : null}
    </>
  );
}
/* ------------------------------------------------------------------ */
/* Add / subtract (`vt`)                                               */
/* ------------------------------------------------------------------ */

function AddSubtractTool({ operation }: { operation: "add" | "subtract" }) {
  const label = useLabel();
  const [firstState, setFirstState] = useState(5);
  const [secondState, setSecondState] = useState(3);
  const { a, b, result } = addSubtract(operation, firstState, secondState);
  useEffect(() => {
    if (b !== secondState) setSecondState(b);
  }, [b, secondState]);
  const isAdd = operation === "add";
  return (
    <>
      <div className="operands">
        <label className="field">
          {label("First number", "ਪਹਿਲੀ ਸੰਖਿਆ")}
          <input
            type="number"
            inputMode="numeric"
            value={a}
            min={0}
            max={COUNT_LIMIT}
            onChange={(event) => setFirstState(event.currentTarget.valueAsNumber)}
          />
        </label>
        <label className="field">
          {label("Second number", "ਦੂਜੀ ਸੰਖਿਆ")}
          <input
            type="number"
            inputMode="numeric"
            value={b}
            min={0}
            max={isAdd ? COUNT_LIMIT : a}
            onChange={(event) => setSecondState(event.currentTarget.valueAsNumber)}
          />
        </label>
        <div className="lab-result">
          <span>{label("Result", "ਨਤੀਜਾ")}</span>
          <output data-testid="result" aria-live="polite">
            {result}
          </output>
        </div>
      </div>
      <p className="muted">
        {isAdd
          ? label(
              "Choose whole numbers from 0 to 10.",
              "0 ਤੋਂ 10 ਤੱਕ ਦੀਆਂ ਪੂਰਨ ਸੰਖਿਆਵਾਂ ਚੁਣੋ।",
            )
          : label(
              "The second number can be at most the first, so the result stays at zero or above.",
              "ਦੂਜੀ ਸੰਖਿਆ ਪਹਿਲੀ ਤੱਕ ਹੋ ਸਕਦੀ ਹੈ, ਤਾਂ ਜੋ ਨਤੀਜਾ ਜ਼ੀਰੋ ਜਾਂ ਵੱਧ ਰਹੇ।",
            )}
      </p>
      <div className="diagram-panel">
        <Equation value={`${a}${isAdd ? "+" : "-"}${b}=${result}`} />
        <CounterVisual operation={operation} a={a} b={b} />
      </div>
      <h2>{label("Number line", "ਸੰਖਿਆ ਰੇਖਾ")}</h2>
      <NumberLine operation={operation} a={a} b={b} />
      <p>
        {isAdd
          ? label(
              `Start at ${a}. Move ${b} steps right to reach ${result}.`,
              `${a} ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ। ${b} ਕਦਮ ਸੱਜੇ ਜਾ ਕੇ ${result} ਉੱਤੇ ਪਹੁੰਚੋ।`,
            )
          : label(
              `Start at ${a}. Move ${b} steps left to reach ${result}.`,
              `${a} ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ। ${b} ਕਦਮ ਖੱਬੇ ਜਾ ਕੇ ${result} ਉੱਤੇ ਪਹੁੰਚੋ।`,
            )}
      </p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Tool list (`le`) and shell (`qt`)                                   */
/* ------------------------------------------------------------------ */

type MathLabOperation =
  | "add"
  | "subtract"
  | "fraction"
  | "fraction-calculate"
  | "decimal"
  | "percentage"
  | "ratio"
  | "rates"
  | "signed"
  | "powers"
  | "equation"
  | "inequality"
  | "linear-graph"
  | "graphing"
  | "systems"
  | "polynomials"
  | "polynomial-products"
  | "quadratics"
  | "inverse-functions";

interface MathLabTool {
  id: MathLabOperation;
  icon: LucideIcon;
  en: string;
  pa: string;
}

const MATH_LAB_TOOLS: MathLabTool[] = [
  { id: "add", icon: Plus, en: "Addition", pa: "ਜੋੜ" },
  { id: "subtract", icon: Minus, en: "Subtraction", pa: "ਘਟਾਓ" },
  { id: "fraction", icon: Divide, en: "Fractions", pa: "ਭਿੰਨਾਂ" },
  { id: "fraction-calculate", icon: Calculator, en: "Fraction calculation", pa: "ਭਿੰਨਾਂ ਦਾ ਹਿਸਾਬ" },
  { id: "decimal", icon: Grid2x2, en: "Decimals", pa: "ਦਸ਼ਮਲਵ" },
  { id: "percentage", icon: Percent, en: "Percentages", pa: "ਪ੍ਰਤੀਸ਼ਤ" },
  { id: "ratio", icon: Split, en: "Ratios", pa: "ਅਨੁਪਾਤ" },
  { id: "rates", icon: Table2, en: "Rates", pa: "ਦਰਾਂ" },
  { id: "signed", icon: MoveHorizontal, en: "Integers", pa: "Integers" },
  { id: "powers", icon: Superscript, en: "Powers and roots", pa: "ਘਾਤਾਂ ਅਤੇ ਵਰਗਮੂਲ" },
  { id: "equation", icon: Scale, en: "Equations", pa: "ਸਮੀਕਰਨ" },
  { id: "inequality", icon: MoveRight, en: "Inequalities", pa: "ਅਸਮਾਨਤਾਵਾਂ" },
  { id: "linear-graph", icon: ChartLine, en: "Linear graphs", pa: "ਰੇਖੀ Graph" },
  { id: "graphing", icon: ChartLine, en: "Graphing", pa: "Graph" },
  { id: "systems", icon: X, en: "Simultaneous equations", pa: "ਸਮਕਾਲੀ ਸਮੀਕਰਨ" },
  { id: "polynomials", icon: Table2, en: "Polynomials", pa: "ਬਹੁਪਦ" },
  { id: "polynomial-products", icon: Grid2x2, en: "Products and factors", pa: "ਗੁਣਨਫਲ ਅਤੇ ਗੁਣਨਖੰਡ" },
  { id: "quadratics", icon: Superscript, en: "Quadratic equations", pa: "ਦੋਘਾਤੀ ਸਮੀਕਰਨ" },
  { id: "inverse-functions", icon: ChartLine, en: "Exponentials and logs", pa: "ਘਾਤੀ ਅਤੇ ਲਘੂਗਣਕੀ Functions" },
];

const TOOL_IDS = new Set<string>(MATH_LAB_TOOLS.map((tool) => tool.id));

export default function MathLab() {
  const [searchParams, setSearchParams] = useSearchParams();
  const label = useLabel();
  const [resetKey, setResetKey] = useState(0);
  const operationParam = searchParams.get("operation");
  const operation: MathLabOperation =
    operationParam && TOOL_IDS.has(operationParam)
      ? (operationParam as MathLabOperation)
      : "add";
  const operatorParam = searchParams.get("operator") ?? "add";
  // Operator sub-selections (fraction calculator, decimal tool) come from
  // the same `?operator=` param; unknown values fall back to "add".
  const fractionOperator = OPERATORS.some((option) => option.id === operatorParam)
    ? operatorParam
    : "add";
  const decimalOperator = fractionOperator;
  const setOperation = (next: MathLabOperation) => setSearchParams({ operation: next });
  const setOperator = (nextOperation: MathLabOperation, nextOperator: string) =>
    setSearchParams({ operation: nextOperation, operator: nextOperator });

  return (
    <>
      <PageHeader
        title={label("Math Laboratory", "ਗਣਿਤ ਲੈਬ")}
        description={label(
          "Explore arithmetic, equations, graphs and polynomials.",
          "ਅੰਕਗਣਿਤ, ਸਮੀਕਰਨ, Graph ਅਤੇ ਬਹੁਪਦ ਅਜ਼ਮਾਓ।",
        )}
      />
      <section className="panel lab-panel">
        <div className="split wrap">
          <div className="segmented math-lab-buttons" role="group" aria-label={label("Operation", "ਕਿਰਿਆ")}>
            {MATH_LAB_TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  aria-pressed={operation === tool.id}
                  onClick={() => setOperation(tool.id)}
                >
                  <Icon size={17} aria-hidden="true" />
                  {label(tool.en, tool.pa)}
                </button>
              );
            })}
          </div>
          <label className="field math-lab-picker">
            {label("Math tool", "ਗਣਿਤ ਦਾ ਔਜ਼ਾਰ")}
            <select
              value={operation}
              onChange={(event) => setOperation(event.currentTarget.value as MathLabOperation)}
            >
              {MATH_LAB_TOOLS.map((tool) => (
                <option key={tool.id} value={tool.id}>
                  {label(tool.en, tool.pa)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="button secondary"
            onClick={() => setResetKey((key) => key + 1)}
          >
            <RotateCcw size={16} aria-hidden="true" />
            {label("Reset values", "ਮੁੱਲ ਮੁੜ ਸੈੱਟ ਕਰੋ")}
          </button>
        </div>
        {operation === "fraction" && <FractionBars key={resetKey} />}
        {operation === "fraction-calculate" && (
          <FractionCalculator
            key={resetKey}
            operator={fractionOperator}
            onOperatorChange={(next) => setOperator("fraction-calculate", next)}
          />
        )}
        {operation === "decimal" && (
          <DecimalsTool
            key={resetKey}
            operator={decimalOperator}
            onOperatorChange={(next) => setOperator("decimal", next)}
          />
        )}
        {operation === "percentage" && <PercentageTool key={resetKey} />}
        {operation === "ratio" && <RatioTool key={resetKey} />}
        {operation === "rates" && (
          <RatesTool
            key={resetKey}
            mode={operatorParam === "proportion" ? "proportion" : "unit"}
            onModeChange={(next) => setOperator("rates", next)}
          />
        )}
        {operation === "signed" && (
          <SignedLineTool
            key={resetKey}
            operation={operatorParam === "subtract" ? "subtract" : "add"}
            onOperationChange={(next) => setOperator("signed", next)}
          />
        )}
        {operation === "powers" && (
          <PowersAndRootsTool
            key={resetKey}
            mode={operatorParam === "root" ? "root" : "power"}
            onModeChange={(next) => setOperator("powers", next)}
          />
        )}
        {operation === "equation" && <EquationBalance key={resetKey} />}
        {operation === "inequality" && <InequalityTool key={resetKey} />}
        {operation === "linear-graph" && <LinearGraphTool key={resetKey} />}
        {operation === "graphing" && <GraphLab key={resetKey} />}
        {operation === "systems" && <SystemsTool key={resetKey} />}
        {operation === "polynomials" && <PolynomialsTool key={resetKey} />}
        {operation === "polynomial-products" && (
          <ProductsAndFactorsTool
            key={resetKey}
            mode={operatorParam === "factor" ? "factor" : "multiply"}
            onModeChange={(next) => setOperator("polynomial-products", next)}
          />
        )}
        {operation === "quadratics" && (
          <QuadraticsTool
            key={resetKey}
            method={operatorParam === "square" ? "square" : "formula"}
            onMethodChange={(next) => setOperator("quadratics", next)}
          />
        )}
        {operation === "inverse-functions" && (
          <InverseFunctionsTool
            key={resetKey}
            mode={operatorParam === "logarithm" ? "logarithm" : "exponential"}
            onModeChange={(next) => setOperator("inverse-functions", next)}
          />
        )}
        {(operation === "add" || operation === "subtract") && (
          <AddSubtractTool key={resetKey} operation={operation} />
        )}
      </section>
    </>
  );
}
