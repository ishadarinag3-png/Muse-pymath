/**
 * Lesson diagram renderer — faithful port of the bundle's `bi` (Math chunk)
 * and all of its subcomponents. Each `kind` in the lesson data maps to one
 * visual; the maths behind each visual comes from src/lib/math.ts.
 *
 * Also exported for MathLab: NumberLine (`yi`).
 */
import { useId } from "react";
import { ArrowRight } from "lucide-react";
import type { Diagram as DiagramData, Fraction } from "../../data/types";
import { useAcademy } from "../../lib/progress";
import { useLabel } from "../../lib/label";
import {
  COUNT_LIMIT,
  DECIMAL_PLACES,
  ROOT_DECIMAL_PLACES,
  addDecimals,
  addSubtract,
  calculateDecimals,
  calculateFractions,
  combinePolynomials,
  formatDecimalUnits,
  formatFractionPlain,
  formatFractionTex,
  formatLinearTerm,
  formatMinus,
  formatPolynomialTex,
  linearGraphPoint,
  multiplyBinomials,
  powerValue,
  rootInfo,
  scaledFractionToDecimal,
  solveInequality,
  solveQuadratic,
  solveSystem,
  signedCalc,
  tickRange,
  type SystemSolution,
} from "../../lib/math";
import { Equation } from "./Equation";

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function Dots({ count, className = "" }: { count: number; className?: string }) {
  return (
    <span aria-hidden="true" className={"dots " + className}>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

/** `xa` — fraction bar: `numerator` of `denominator` equal parts shaded. */
function FractionBar({ numerator, denominator }: Fraction) {
  const label = useLabel();
  return (
    <div
      className="fraction-bar"
      role="img"
      aria-label={label(
        `${numerator} of ${denominator} equal parts shaded`,
        `${denominator} ਬਰਾਬਰ ਹਿੱਸਿਆਂ ਵਿੱਚੋਂ ${numerator} ਰੰਗੇ ਹੋਏ ਹਨ`,
      )}
    >
      {Array.from({ length: denominator }, (_, i) => (
        <span key={i} className={i < numerator ? "fraction-shaded" : ""} />
      ))}
    </div>
  );
}

/** `R1` — balance scale showing coefficient boxes of x + constant = total. */
function Balance({
  coefficient,
  constant,
  total,
}: {
  coefficient: number;
  constant: number;
  total: number;
}) {
  const label = useLabel();
  const leftX = 126;
  const rightX = 394;
  const startX = leftX - (coefficient * 22 + 38) / 2;
  return (
    <svg
      viewBox="0 0 520 108"
      role="img"
      className="balance-diagram"
      aria-label={label(
        `Balance showing ${coefficient} boxes of x plus ${constant} equal to ${total}`,
        `ਤੱਕੜੀ ਉੱਤੇ x ਦੇ ${coefficient} ਡੱਬੇ ਅਤੇ ${constant}, ${total} ਦੇ ਬਰਾਬਰ ਹਨ`,
      )}
    >
      <path
        className="balance-beam"
        d="M 33 61 H 219 M 301 61 H 487 M 126 61 V 77 H 394 V 61 M 241 99 H 279 L 260 77 Z"
      />
      {Array.from({ length: coefficient }, (_, i) => {
        const x = startX + i * 22;
        return (
          <g key={i}>
            <rect className="balance-box" x={x} y={35} width={20} height={22} rx={4} />
            <text className="balance-variable" x={x + 10} y={50} textAnchor="middle">
              x
            </text>
          </g>
        );
      })}
      <text className="balance-number" x={startX + coefficient * 22 + 4} y={50}>
        + {constant}
      </text>
      <rect className="balance-total" x={rightX - 26} y={28} width={52} height={29} rx={6} />
      <text className="balance-number" x={rightX} y={48} textAnchor="middle">
        {total}
      </text>
    </svg>
  );
}

/** `hi` — counter visual for add/subtract. */
function CounterVisual({
  operation,
  a,
  b,
}: {
  operation: "add" | "subtract";
  a: number;
  b: number;
}) {
  const label = useLabel();
  const model = addSubtract(operation, a, b);
  const isAdd = operation === "add";
  return (
    <div
      className="counter-visual"
      role="img"
      aria-label={
        isAdd
          ? label(
              `${model.a} first counters and ${model.b} added counters, ${model.result} total`,
              `${model.a} ਪਹਿਲੇ ਅਤੇ ${model.b} ਹੋਰ ਟੋਕਨ, ਕੁੱਲ ${model.result}`,
            )
          : label(
              `${model.a} starting counters, ${model.b} crossed out, ${model.result} remaining`,
              `${model.a} ਸ਼ੁਰੂਆਤੀ ਟੋਕਨ, ${model.b} ਹਟਾਏ, ${model.result} ਬਾਕੀ`,
            )
      }
    >
      <Dots count={isAdd ? model.a : model.result} />
      <Dots count={model.b} className={isAdd ? "mint-dots" : "removed-dots"} />
    </div>
  );
}

/**
 * `yi` — number line for add/subtract, with one jump arc per step.
 * Also used by MathLab's add/subtract tool.
 */
export function NumberLine({
  operation,
  a,
  b,
}: {
  operation: "add" | "subtract";
  a: number;
  b: number;
}) {
  const label = useLabel();
  const { result } = addSubtract(operation, a, b);
  const max = operation === "add" ? Math.max(COUNT_LIMIT, result) : COUNT_LIMIT;
  const x = (value: number) => 30 + (value / max) * 540;
  const direction = operation === "add" ? 1 : -1;
  return (
    <svg
      viewBox="0 0 600 95"
      role="img"
      aria-label={label(
        `Number line from 0 to ${max}. Start at ${a}, move ${b} steps and end at ${result}.`,
        `0 ਤੋਂ ${max} ਦੀ ਸੰਖਿਆ ਰੇਖਾ। ${a} ਤੋਂ ${b} ਕਦਮ ਲੈ ਕੇ ${result} ਉੱਤੇ ਪਹੁੰਚੋ।`,
      )}
      className="number-line"
    >
      <line x1={30} x2={570} y1={58} y2={58} />
      {Array.from({ length: max + 1 }, (_, i) => (
        <g key={i}>
          <line x1={x(i)} x2={x(i)} y1={53} y2={63} />
          <text x={x(i)} y={83} textAnchor="middle">
            {i}
          </text>
        </g>
      ))}
      {Array.from({ length: b }, (_, i) => {
        const from = x(a + i * direction);
        const to = x(a + (i + 1) * direction);
        return (
          <g key={i} className="jump">
            <path d={`M ${from} 50 Q ${(from + to) / 2} 8 ${to} 50`} fill="none" />
            <path
              d={`M ${to - 7 * direction} 46 L ${to} 50 L ${to - 1 * direction} 41`}
              fill="none"
            />
          </g>
        );
      })}
      <circle cx={x(a)} cy={58} r={5} className="line-start" />
      <circle cx={x(result)} cy={58} r={4} className="line-result" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Fractions                                                           */
/* ------------------------------------------------------------------ */

/** `Ls` — fraction multiplication area: rows x columns overlap grid. */
function FractionArea({ first, second }: { first: Fraction; second: Fraction }) {
  const label = useLabel();
  const total = first.denominator * second.denominator;
  const overlap = first.numerator * second.numerator;
  return (
    <div
      className="fraction-area"
      role="img"
      style={{ gridTemplateColumns: `repeat(${second.denominator}, minmax(0, 1fr))` }}
      aria-label={label(
        `Overlap shades ${overlap} of ${total} cells. The grid has ${first.denominator} rows and ${second.denominator} columns.`,
        `ਸਾਂਝੇ ਹਿੱਸੇ ਵਿੱਚ ${total} ਵਿੱਚੋਂ ${overlap} ਖਾਣੇ ਰੰਗੇ ਹਨ। ${first.denominator} ਕਤਾਰਾਂ ਅਤੇ ${second.denominator} ਕਾਲਮ ਹਨ।`,
      )}
    >
      {Array.from({ length: total }, (_, i) => {
        const inRow = Math.floor(i / second.denominator) < first.numerator;
        const inColumn = i % second.denominator < second.numerator;
        return (
          <span
            key={i}
            className={
              inRow && inColumn ? "area-overlap" : inRow ? "area-row" : inColumn ? "area-column" : undefined
            }
          />
        );
      })}
    </div>
  );
}

/** `Ps` — fraction operation diagram (bars, or the area grid for multiply). */
function FractionCalc({
  operator,
  first,
  second,
}: {
  operator: "add" | "subtract" | "multiply" | "divide";
  first: Fraction;
  second: Fraction;
}) {
  const label = useLabel();
  const model = calculateFractions(operator, first, second);
  if (!model) return null;
  if (operator === "multiply") {
    return (
      <>
        <FractionArea first={first} second={second} />
        <p className="diagram-note">
          {label(
            `Count the striped cells where ${first.numerator} selected rows and ${second.numerator} selected columns overlap.`,
            `ਉਹ ਧਾਰੀਦਾਰ ਖਾਣੇ ਗਿਣੋ ਜਿੱਥੇ ਚੁਣੀਆਂ ${first.numerator} ਕਤਾਰਾਂ ਅਤੇ ${second.numerator} ਕਾਲਮ ਮਿਲਦੇ ਹਨ।`,
          )}
        </p>
      </>
    );
  }
  const shown =
    operator !== "divide" && model.left.denominator <= 24
      ? [model.left, model.right]
      : [first, second];
  return (
    <div className="fraction-panel">
      {shown.map(({ numerator, denominator }, i) => (
        <div key={i} className="fraction-row">
          <span>
            {numerator}/{denominator}
          </span>
          <FractionBar numerator={numerator} denominator={denominator} />
        </div>
      ))}
      <p className="diagram-note">
        {operator === "divide"
          ? label(
              "Both strips use the same whole. How many second shares fit in the first?",
              "ਦੋਵੇਂ ਪੱਟੀਆਂ ਇੱਕੋ ਪੂਰੀ ਮਾਤਰਾ ਦਿਖਾਉਂਦੀਆਂ ਹਨ। ਦੂਜੇ ਹਿੱਸੇ ਵਿੱਚੋਂ ਕਿੰਨੇ ਪਹਿਲੇ ਵਿੱਚ ਸਮਾਉਂਦੇ ਹਨ?",
            )
          : shown[0] === model.left
            ? label(
                "The lines mark equal-sized pieces in both strips.",
                "ਲਕੀਰਾਂ ਦੋਹਾਂ ਪੱਟੀਆਂ ਵਿੱਚ ਇੱਕੋ ਆਕਾਰ ਦੇ ਹਿੱਸੇ ਦਿਖਾਉਂਦੀਆਂ ਹਨ।",
              )
            : label(
                "Both strips use the same whole. The calculation below shows the shared denominator.",
                "ਦੋਵੇਂ ਪੱਟੀਆਂ ਇੱਕੋ ਪੂਰੀ ਮਾਤਰਾ ਦਿਖਾਉਂਦੀਆਂ ਹਨ। ਹੇਠਲਾ ਹਿਸਾਬ ਸਾਂਝਾ Denominator ਦਿਖਾਉਂਦਾ ਹੈ।",
              )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Decimals                                                            */
/* ------------------------------------------------------------------ */

/** `Gs` — decimal place-value chart for an addition/subtraction. */
function DecimalChart({
  left,
  right,
  result,
  operator = "add",
}: {
  left: string;
  right: string;
  result: string;
  operator?: "add" | "subtract";
}) {
  const label = useLabel();
  const rows = [
    { name: label("First", "ਪਹਿਲਾ"), value: left },
    { name: label("Second", "ਦੂਜਾ"), value: right },
    {
      name: operator === "add" ? label("Sum", "ਜੋੜ") : label("Difference", "ਅੰਤਰ"),
      value: result,
    },
  ];
  const negative = result.startsWith("-");
  const [, fractionPart = ""] = result.split(".");
  const wholeWidth = Math.max(
    ...rows.map(({ value }) => value.replace(/^-/, "").split(".")[0].length),
  );
  const wholeColumns = [
    { value: "1000", name: label("Thousands", "ਹਜ਼ਾਰ") },
    { value: "100", name: label("Hundreds", "ਸੈਂਕੜੇ") },
    { value: "10", name: label("Tens", "ਦਹਾਈਆਂ") },
    { value: "1", name: label("Ones", "ਇਕਾਈਆਂ") },
  ].slice(-wholeWidth);
  const decimalColumns = [
    { value: ".", name: label("Decimal point", "ਦਸ਼ਮਲਵ ਬਿੰਦੂ") },
    { value: "0.1", name: label("Tenths", "ਦਸਵੇਂ ਹਿੱਸੇ") },
    { value: "0.01", name: label("Hundredths", "ਸੌਵੇਂ ਹਿੱਸੇ") },
    { value: "0.001", name: label("Thousandths", "ਹਜ਼ਾਰਵੇਂ ਹਿੱਸੇ") },
  ].slice(0, fractionPart.length ? fractionPart.length + 1 : 0);
  return (
    <table className="decimal-chart">
      <caption className="sr-only">
        {label("Decimal place-value columns", "ਦਸ਼ਮਲਵ ਸਥਾਨ-ਮੁੱਲ ਦੇ ਕਾਲਮ")}
      </caption>
      <thead>
        <tr>
          <th scope="col">{label("Value", "ਮੁੱਲ")}</th>
          {negative && (
            <th scope="col" aria-label={label("Sign", "ਚਿੰਨ੍ਹ")}>
              ±
            </th>
          )}
          {[...wholeColumns, ...decimalColumns].map(({ value, name }) => (
            <th
              key={value}
              scope="col"
              aria-label={name}
              title={name}
              className={value === "." ? "decimal-point-cell" : undefined}
            >
              {value}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, value }) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            {negative && <td>{value.startsWith("-") ? "−" : ""}</td>}
            {Array.from(
              value.replace(/^-/, "").padStart(wholeColumns.length + decimalColumns.length),
              (char, i) => (
                <td key={i} className={char === "." ? "decimal-point-cell" : undefined}>
                  {char}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** `Us` — decimal product: places table plus the integer working. */
function DecimalProduct({
  product,
}: {
  product: NonNullable<ReturnType<typeof calculateDecimals>>;
}) {
  const label = useLabel();
  return (
    <>
      <dl className="decimal-product">
        <div>
          <dt>{label("First factor places", "ਪਹਿਲੇ ਗੁਣਕ ਦੀਆਂ ਦਸ਼ਮਲਵ ਥਾਵਾਂ")}</dt>
          <dd>{product.leftPlaces}</dd>
        </div>
        <div>
          <dt>{label("Second factor places", "ਦੂਜੇ ਗੁਣਕ ਦੀਆਂ ਦਸ਼ਮਲਵ ਥਾਵਾਂ")}</dt>
          <dd>{product.rightPlaces}</dd>
        </div>
        <div>
          <dt>{label("Product places", "ਗੁਣਨਫਲ ਦੀਆਂ ਦਸ਼ਮਲਵ ਥਾਵਾਂ")}</dt>
          <dd>{product.productPlaces}</dd>
        </div>
      </dl>
      <Equation
        value={String.raw`${product.integerLeft}\times${product.integerRight}=${product.integerProduct}`}
      />
      <Equation
        value={String.raw`\frac{${product.integerProduct}}{${10 ** (product.productPlaces ?? 0)}}=${product.result}`}
      />
    </>
  );
}

/** `Rs` — show an exact decimal, else the unreduced fraction. */
function decimalOrFraction(model: { exact: boolean; decimal: string; numerator: number; denominator: number }): string {
  return model.exact ? model.decimal : `${model.numerator}/${model.denominator}`;
}

/** `Is` — truncation note for an inexact decimal preview. */
function TruncationNote({ exact }: { exact: boolean }) {
  const label = useLabel();
  if (exact) return null;
  return (
    <p className="diagram-note">
      {label(
        `The decimal preview is truncated to ${DECIMAL_PLACES} places.`,
        `ਦਸ਼ਮਲਵ ਰੂਪ ${DECIMAL_PLACES} ਥਾਵਾਂ ਤੱਕ ਕੱਟਿਆ ਗਿਆ ਹੈ।`,
      )}
    </p>
  );
}

/** `$s` — decimal quotient: scale to whole numbers, then divide. */
function DecimalQuotient({
  model,
}: {
  model: NonNullable<ReturnType<typeof calculateDecimals>>;
}) {
  const label = useLabel();
  const scale = 10 ** (model.places ?? 0);
  const leftTex = String.raw`\frac{${model.left}}{${model.right}}`;
  const wholeTex = String.raw`\frac{${model.integerLeft}}{${model.integerRight}}`;
  const reducedTex = formatFractionTex({
    numerator: model.numerator ?? 0,
    denominator: model.denominator ?? 1,
  });
  const chain = [...new Set([leftTex, wholeTex, reducedTex])].join("=");
  const tail =
    model.exact === true
      ? model.denominator === 1
        ? ""
        : "=" + (model.decimal ?? "")
      : String.raw`\approx${model.decimal ?? ""}`;
  return (
    <>
      <p>
        {scale === 1
          ? label("Both numbers are already whole.", "ਦੋਵੇਂ ਸੰਖਿਆਵਾਂ ਪਹਿਲਾਂ ਹੀ ਪੂਰਨ ਹਨ।")
          : label(
              `Multiply both numbers by ${scale} to use whole numbers.`,
              `ਪੂਰਨ ਸੰਖਿਆਵਾਂ ਲਈ ਦੋਹਾਂ ਸੰਖਿਆਵਾਂ ਨੂੰ ${scale} ਨਾਲ ਗੁਣਾ ਕਰੋ।`,
            )}
      </p>
      <Equation value={chain + tail} />
      <TruncationNote exact={model.exact === true} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Rates, percentages, ratios                                          */
/* ------------------------------------------------------------------ */

/** `Fs` — rate table (unit rate or proportion). */
function RateTable({
  mode,
  quantity,
  units,
  target,
}: {
  mode: "unit" | "proportion";
  quantity: number;
  units: number;
  target: number;
}) {
  const label = useLabel();
  const model = scaledFractionToDecimal(quantity, units, target);
  if (!model) return null;
  return (
    <table className="rate-table">
      <caption className="sr-only">{label("Matching quantities", "ਇਕਸਾਰ ਮਾਤਰਾਵਾਂ")}</caption>
      <thead>
        <tr>
          <th scope="col">{label("Example", "ਉਦਾਹਰਨ")}</th>
          <th scope="col">
            {mode === "unit"
              ? label("Cost (rupees)", "ਕੀਮਤ (ਰੁਪਏ)")
              : label("Flour (cups)", "ਆਟਾ (ਕੱਪ)")}
          </th>
          <th scope="col">
            {mode === "unit" ? label("Notebooks", "ਕਾਪੀਆਂ") : label("Batches", "ਬੈਚ")}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">{label("Original", "ਮੂਲ")}</th>
          <td>{quantity}</td>
          <td>{units}</td>
        </tr>
        <tr>
          <th scope="row">
            {mode === "unit" ? label("Per unit", "ਪ੍ਰਤੀ ਇਕਾਈ") : label("Scaled", "ਬਦਲਿਆ")}
          </th>
          <td>{decimalOrFraction(model)}</td>
          <td>{target}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** `Hs` — percentage grid: 100 cells, `rate` shaded. */
function PercentageGrid({ rate }: { rate: number }) {
  const label = useLabel();
  return (
    <div
      className="percentage-grid"
      role="img"
      aria-label={label(
        `${rate} of 100 equal cells shaded`,
        `100 ਬਰਾਬਰ ਖਾਣਿਆਂ ਵਿੱਚੋਂ ${rate} ਰੰਗੇ ਹਨ`,
      )}
    >
      {Array.from({ length: 100 }, (_, i) => (
        <span key={i} className={i < rate ? "percentage-shaded" : undefined} />
      ))}
    </div>
  );
}

/** `Os` — ratio strip: two flex-grown parts. */
function RatioStrip({ first, second }: { first: number; second: number }) {
  const label = useLabel();
  return (
    <div
      className="ratio-strip"
      role="img"
      aria-label={label(
        `${first} red parts and ${second} blue parts`,
        `${first} ਲਾਲ ਅਤੇ ${second} ਨੀਲੇ ਹਿੱਸੇ`,
      )}
    >
      <span className="ratio-first" style={{ flexGrow: first }}>
        {first}
      </span>
      <span className="ratio-second" style={{ flexGrow: second }}>
        {second}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Signed numbers, powers, roots                                       */
/* ------------------------------------------------------------------ */

/** `Zs` — signed number line with a jump from `start` by `movement`. */
function SignedNumberLine({
  start,
  movement,
  result,
}: {
  start: number;
  movement: number;
  result: number;
}) {
  const label = useLabel();
  const min = Math.min(-5, Math.floor(Math.min(start, result) / 5) * 5);
  const max = Math.max(5, Math.ceil(Math.max(start, result) / 5) * 5);
  const x = (value: number) => 30 + ((value - min) / (max - min)) * 540;
  const direction = Math.sign(movement);
  const endX = x(result);
  const description =
    movement === 0
      ? label(`Start and end at ${start}. No movement.`, `${start} ਉੱਤੇ ਸ਼ੁਰੂ ਅਤੇ ਅੰਤ। ਕੋਈ ਚਾਲ ਨਹੀਂ।`)
      : label(
          `Start at ${start}, move ${Math.abs(movement)} places ${movement > 0 ? "right" : "left"}, and end at ${result}.`,
          `${start} ਤੋਂ ${movement > 0 ? "ਸੱਜੇ" : "ਖੱਬੇ"} ${Math.abs(movement)} ਥਾਵਾਂ ਜਾਓ ਅਤੇ ${result} ਉੱਤੇ ਰੁਕੋ।`,
        );
  return (
    <svg
      viewBox="0 0 600 99"
      role="img"
      aria-label={description}
      className="number-line signed-line"
    >
      <line x1={x(min)} x2={x(max)} y1={56} y2={56} />
      {Array.from({ length: max - min + 1 }, (_, i) => {
        const value = i + min;
        const labelled = max - min <= 14 || value % 5 === 0;
        return (
          <g key={value}>
            <line x1={x(value)} x2={x(value)} y1={labelled ? 50 : 53} y2={labelled ? 62 : 59} />
            {labelled && (
              <text x={x(value)} y={83} textAnchor="middle">
                {value}
              </text>
            )}
          </g>
        );
      })}
      <circle className="line-start" cx={x(start)} cy={56} r={5} />
      <circle className="line-result" cx={endX} cy={56} r={3.5} />
      {movement !== 0 && (
        <g className="jump" fill="none">
          <path d={`M ${x(start)} 43 V 28 H ${endX}`} />
          <path d={`M ${endX - 7 * direction} 23 L ${endX} 28 L ${endX - 7 * direction} 33`} />
        </g>
      )}
    </svg>
  );
}

/** Parenthesise a negative base, as the bundle's `ma` does. */
function formatBase(value: number): string {
  return value < 0 ? `(${value})` : String(value);
}

/** `Ks` — power diagram: the base repeated as a factor. */
function PowerDiagram({
  base,
  exponent,
  result,
}: {
  base: number;
  exponent: number;
  result: number;
}) {
  const label = useLabel();
  const expanded =
    exponent > 1
      ? "=" + Array.from({ length: exponent }, () => formatBase(base)).join(String.raw`\times`)
      : "";
  return (
    <>
      <Equation value={`${formatBase(base)}^{${exponent}}${expanded}=${result}`} />
      <p>
        {exponent === 0
          ? label(
              "A nonzero base to the zero power equals 1.",
              "ਸਿਫ਼ਰ ਤੋਂ ਵੱਖਰੇ Base ਦੀ ਸਿਫ਼ਰ ਘਾਤ 1 ਹੈ।",
            )
          : label(
              `The entire base appears as a factor ${exponent} time${exponent === 1 ? "" : "s"}.`,
              `ਪੂਰਾ Base ਗੁਣਕ ਵਜੋਂ ${exponent} ਵਾਰ ਆਉਂਦਾ ਹੈ।`,
            )}
      </p>
    </>
  );
}

/** `da` — one square grid of `side` x `side` tiles. */
function SquareGrid({ side }: { side: number }) {
  const label = useLabel();
  return (
    <div className="square-grid-wrap">
      {side > 0 && (
        <div
          className="square-grid"
          role="img"
          aria-label={label(
            `${side} by ${side} square with ${side * side} tiles`,
            `${side} ਗੁਣਾ ${side} ਦਾ ਵਰਗ, ${side * side} ਟਾਇਲਾਂ`,
          )}
          style={{ "--square-side": side, gridTemplateColumns: `repeat(${side}, 1fr)` } as React.CSSProperties}
        >
          {Array.from({ length: side * side }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      )}
      <b>
        {side} × {side} = {side * side}
      </b>
    </div>
  );
}

/** `Js` — root diagram: bracketing square grids plus the estimate. */
function RootDiagram({ radicand }: { radicand: number }) {
  const label = useLabel();
  const model = rootInfo(radicand);
  if (!model) return null;
  return (
    <>
      <div className="square-grid-pair">
        <SquareGrid side={model.lower} />
        {!model.exact && <SquareGrid side={model.upper} />}
      </div>
      {model.exact ? (
        <Equation value={String.raw`\sqrt{${radicand}}=${model.decimal}`} />
      ) : (
        <>
          <Equation
            value={String.raw`${model.lower}<\sqrt{${radicand}}<${model.upper}\qquad\sqrt{${radicand}}\approx${model.decimal}`}
          />
          <p className="diagram-note">
            {label(
              `The decimal preview is truncated to ${ROOT_DECIMAL_PLACES} places.`,
              `ਦਸ਼ਮਲਵ ਰੂਪ ${ROOT_DECIMAL_PLACES} ਥਾਵਾਂ ਤੱਕ ਕੱਟਿਆ ਗਿਆ ਹੈ।`,
            )}
          </p>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Inequalities, linear graphs, systems, polynomials, quadratics       */
/* ------------------------------------------------------------------ */

/** `ai` — inequality number line with the solution endpoint. */
function InequalityDiagram({
  solution,
}: {
  solution: NonNullable<ReturnType<typeof solveInequality>>;
}) {
  const label = useLabel();
  const { numerator, denominator, inclusive, direction } = solution;
  const value = numerator / denominator;
  const shown = denominator === 1 ? formatMinus(numerator) : `${formatMinus(numerator)}/${denominator}`;
  const extent = Math.max(5, Math.ceil((Math.abs(value) + 1) / 5) * 5);
  const x = (v: number) => 24 + ((v + extent) * 472) / (2 * extent);
  const pointX = x(value);
  const endX = direction === "left" ? 24 : 496;
  const arrowX = direction === "left" ? 34 : 486;
  const description = label(
    `${inclusive ? "Closed" : "Open"} endpoint at ${shown}, shaded ${direction}`,
    `${shown} ਉੱਤੇ ${inclusive ? "ਭਰਿਆ" : "ਖੁੱਲ੍ਹਾ"} ਬਿੰਦੂ, ${direction === "left" ? "ਖੱਬੇ" : "ਸੱਜੇ"} ਰੰਗਿਆ`,
  );
  return (
    <svg className="number-line inequality-line" viewBox="0 0 520 88" role="img" aria-label={description}>
      <line x1={24} x2={496} y1={43} y2={43} />
      {Array.from({ length: (extent * 2) / 5 + 1 }, (_, i) => i * 5 - extent).map((tick) => (
        <g key={tick}>
          <line x1={x(tick)} x2={x(tick)} y1={38} y2={49} />
          <text x={x(tick)} y={70} textAnchor="middle">
            {formatMinus(tick)}
          </text>
        </g>
      ))}
      <g className="inequality-highlight">
        <path d={`M ${pointX} 43 H ${endX} M ${arrowX} 36 L ${endX} 43 L ${arrowX} 50`} fill="none" />
        <circle
          cx={pointX}
          cy={43}
          r={6}
          className={inclusive ? "included-endpoint" : "excluded-endpoint"}
        />
      </g>
      <text x={pointX} y={25} textAnchor="middle">
        {shown}
      </text>
    </svg>
  );
}

/** `ni` — linear graph with the selected point and the next point. */
function LinearGraph({
  slope,
  intercept,
  x,
}: {
  slope: number;
  intercept: number;
  x: number;
}) {
  const label = useLabel();
  const clipId = useId();
  const model = linearGraphPoint(slope, intercept, x);
  if (!model) return null;
  const { radius, y, nextY } = model;
  const margin = 28;
  const size = 288;
  const toX = (v: number) => margin + ((v + radius) * size) / (2 * radius);
  const toY = (v: number) => margin + ((radius - v) * size) / (2 * radius);
  const step = radius <= 5 ? 1 : 5;
  const ticks = Array.from({ length: (2 * radius) / step + 1 }, (_, i) => i * step - radius);
  const selected = `(${formatMinus(x)}, ${formatMinus(y)})`;
  const next = `(${formatMinus(x + 1)}, ${formatMinus(nextY)})`;
  return (
    <svg
      className="coordinate-graph"
      viewBox="0 0 344 344"
      role="img"
      aria-label={label(
        `Linear graph, slope ${formatMinus(slope)}, y-intercept ${formatMinus(intercept)}, selected point ${selected}, next point ${next}`,
        `ਰੇਖੀ Graph, Slope ${formatMinus(slope)}, y-intercept ${formatMinus(intercept)}, ਚੁਣਿਆ ਬਿੰਦੂ ${selected}, ਅਗਲਾ ਬਿੰਦੂ ${next}`,
      )}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={margin} y={margin} width={size} height={size} />
        </clipPath>
      </defs>
      <rect className="graph-background" x={margin} y={margin} width={size} height={size} />
      {ticks.map((tick) => (
        <g key={tick} className={tick === 0 ? "graph-axes" : "graph-grid-lines"}>
          <line x1={toX(tick)} x2={toX(tick)} y1={margin} y2={margin + size} />
          <line x1={margin} x2={margin + size} y1={toY(tick)} y2={toY(tick)} />
          {tick !== 0 && (
            <>
              <text x={toX(tick)} y={margin + size + 15} textAnchor="middle">
                {formatMinus(tick)}
              </text>
              <text x={margin - 4} y={toY(tick) + 3} textAnchor="end">
                {formatMinus(tick)}
              </text>
            </>
          )}
        </g>
      ))}
      <g clipPath={`url(#${clipId})`}>
        <line
          className="graph-function"
          x1={toX(-radius)}
          y1={toY(-slope * radius + intercept)}
          x2={toX(radius)}
          y2={toY(slope * radius + intercept)}
        />
        <path className="graph-rise-run" d={`M ${toX(x)} ${toY(y)} H ${toX(x + 1)} V ${toY(nextY)}`} />
      </g>
      <circle className="graph-intercept" cx={toX(0)} cy={toY(intercept)} r={5} />
      <circle className="graph-next-point" cx={toX(x + 1)} cy={toY(nextY)} r={4} />
      <circle className="graph-selected" cx={toX(x)} cy={toY(y)} r={5} />
      <text className="axis-label" x={margin + size + 10} y={toY(0) + 3}>
        x
      </text>
      <text className="axis-label" x={toX(0)} y={margin - 9} textAnchor="middle">
        y
      </text>
      <text x={toX(0) - 8} y={toY(0) + 13}>
        0
      </text>
    </svg>
  );
}

/** `si` — two-line system graph with the intersection point. */
function SystemGraph({
  first,
  second,
  solution,
}: {
  first: [number, number, number];
  second: [number, number, number];
  solution: SystemSolution;
}) {
  const label = useLabel();
  const clipId = useId();
  const point =
    solution.kind === "unique"
      ? [solution.x.numerator / solution.x.denominator, solution.y.numerator / solution.y.denominator]
      : null;
  const extent = Math.max(
    Math.abs(first[2]),
    Math.abs(second[2]),
    ...(point ?? []).map(Math.abs),
  );
  const unit = extent > 20 ? 20 : extent > 5 ? 5 : 2;
  const radius = Math.max(3, Math.ceil(extent / unit) + 1) * unit;
  const margin = 30;
  const size = 282;
  const toX = (v: number) => margin + ((v + radius) * size) / (2 * radius);
  const toY = (v: number) => toX(-v);
  const origin = toX(0);
  const description =
    solution.kind === "unique"
      ? label(
          `Lines cross at (${formatFractionPlain(solution.x)}, ${formatFractionPlain(solution.y)})`,
          `ਰੇਖਾਵਾਂ (${formatFractionPlain(solution.x)}, ${formatFractionPlain(solution.y)}) ਉੱਤੇ ਮਿਲਦੀਆਂ ਹਨ`,
        )
      : solution.kind === "coincident"
        ? label("Coincident lines overlap", "ਦੋਵੇਂ ਰੇਖਾਵਾਂ ਇੱਕੋ ਥਾਂ ਹਨ")
        : label("Parallel lines do not intersect", "ਸਮਾਂਤਰ ਰੇਖਾਵਾਂ ਨਹੀਂ ਮਿਲਦੀਆਂ");
  const lineEndpoints = ([a, b, c]: [number, number, number]) =>
    Math.abs(b) >= Math.abs(a)
      ? { x1: margin, y1: toY((c + a * radius) / b), x2: margin + size, y2: toY((c - a * radius) / b) }
      : { x1: toX((c + b * radius) / a), y1: margin + size, x2: toX((c - b * radius) / a), y2: margin };
  return (
    <svg className="coordinate-graph" viewBox="0 0 344 344" role="img" aria-label={description}>
      <defs>
        <clipPath id={clipId}>
          <rect x={margin} y={margin} width={size} height={size} />
        </clipPath>
      </defs>
      <rect className="graph-background" x={margin} y={margin} width={size} height={size} />
      {Array.from({ length: (2 * radius) / unit + 1 }, (_, i) => i * unit - radius).map((tick) => (
        <g key={tick} className={tick ? "graph-grid-lines" : "graph-axes"}>
          <line x1={toX(tick)} x2={toX(tick)} y1={margin} y2={margin + size} />
          <line x1={margin} x2={margin + size} y1={toY(tick)} y2={toY(tick)} />
          {tick !== 0 && (
            <>
              <text x={toX(tick)} y={margin + size + 15} textAnchor="middle">
                {formatMinus(tick)}
              </text>
              <text x={margin - 4} y={toY(tick) + 3} textAnchor="end">
                {formatMinus(tick)}
              </text>
            </>
          )}
        </g>
      ))}
      <g clipPath={`url(#${clipId})`}>
        <line className="graph-function" {...lineEndpoints(first)} />
        <line className="graph-second-line" {...lineEndpoints(second)} />
        {point && (
          <circle className="graph-intercept" cx={toX(point[0])} cy={toY(point[1])} r={5} />
        )}
      </g>
      <text className="axis-label" x={margin + size + 10} y={origin + 3}>
        x
      </text>
      <text className="axis-label" x={origin} y={margin - 9} textAnchor="middle">
        y
      </text>
      <text x={origin - 8} y={origin + 13}>
        0
      </text>
    </svg>
  );
}

/** `ii` — polynomial coefficient table (P, Q, P ± Q). */
function PolynomialTable({
  first,
  second,
  result,
  operation,
}: {
  first: [number, number, number];
  second: [number, number, number];
  result: [number, number, number];
  operation: "add" | "subtract";
}) {
  const label = useLabel();
  return (
    <table className="polynomial-table">
      <caption>{label("Coefficients by power", "ਘਾਤ ਅਨੁਸਾਰ ਗੁਣਾਂਕ")}</caption>
      <thead>
        <tr>
          <th scope="col">{label("Row", "ਕਤਾਰ")}</th>
          <th scope="col">x²</th>
          <th scope="col">x</th>
          <th scope="col">{label("Constant", "ਅਚਲ ਮੁੱਲ")}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">P</th>
          {first.map((value, i) => (
            <td key={i}>{formatMinus(value)}</td>
          ))}
        </tr>
        <tr>
          <th scope="row">Q</th>
          {second.map((value, i) => (
            <td key={i}>{formatMinus(value)}</td>
          ))}
        </tr>
        <tr>
          <th scope="row">{operation === "add" ? "P + Q" : "P − Q"}</th>
          {result.map((value, i) => (
            <td key={i}>
              <strong>{formatMinus(value)}</strong>
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** `li` — binomial partial-products grid. */
function BinomialGrid({
  first,
  second,
}: {
  first: [number, number];
  second: [number, number];
}) {
  const label = useLabel();
  const model = multiplyBinomials(first, second);
  if (!model) return null;
  const [a, b, c, d] = model.cells;
  const linear = (value: number) => formatPolynomialTex([0, value, 0]);
  return (
    <table className="polynomial-table">
      <caption>{label("Partial products", "ਵੱਖ-ਵੱਖ ਗੁਣਨਫਲ")}</caption>
      <thead>
        <tr>
          <th scope="col">×</th>
          <th scope="col">{linear(second[0])}</th>
          <th scope="col">{formatMinus(second[1])}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">{linear(first[0])}</th>
          <td>{formatPolynomialTex([a, 0, 0])}</td>
          <td>{linear(b)}</td>
        </tr>
        <tr>
          <th scope="row">{formatMinus(first[1])}</th>
          <td>{linear(c)}</td>
          <td>{formatMinus(d)}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** `oi` — quadratic parabola with vertex and roots. */
function QuadraticGraph({ coefficients }: { coefficients: [number, number, number] }) {
  const label = useLabel();
  const clipId = useId();
  const model = solveQuadratic(coefficients);
  if (!model) return null;
  const [a, , c] = coefficients;
  const { vertex, roots } = model;
  const vertexX = vertex.x.numerator / vertex.x.denominator;
  const vertexY = vertex.y.numerator / vertex.y.denominator;
  const xStep = Math.max(
    1,
    Math.ceil((Math.max(Math.abs(vertexX), ...roots.map(({ value }) => Math.abs(value))) + 1) / 4),
  );
  const yStep = Math.max(1, Math.ceil((Math.max(Math.abs(vertexY), Math.abs(c)) + 1) / 4));
  const xRadius = 4 * xStep;
  const margin = 35;
  const size = 274;
  const toX = (v: number) => margin + (size * (0.5 + v / (2 * xRadius)));
  const toY = (v: number) => margin + (size * (0.5 - v / (8 * yStep)));
  const evalAt = (v: number) => a * v ** 2 + coefficients[1] * v + c;
  const path = `M ${toX(-xRadius)} ${toY(evalAt(-xRadius))} Q ${toX(0)} ${toY(c - a * xRadius ** 2)} ${toX(xRadius)} ${toY(evalAt(xRadius))}`;
  const vertexText = `(${formatFractionPlain(vertex.x)}, ${formatFractionPlain(vertex.y)})`;
  const rootsText =
    roots.length === 2
      ? label("two real roots", "ਦੋ ਵਾਸਤਵਿਕ ਮੂਲ")
      : roots.length === 1
        ? label("one real root", "ਇੱਕ ਵਾਸਤਵਿਕ ਮੂਲ")
        : label("no real roots", "ਕੋਈ ਵਾਸਤਵਿਕ ਮੂਲ ਨਹੀਂ");
  return (
    <svg
      className="coordinate-graph"
      viewBox="0 0 344 344"
      role="img"
      aria-label={label(
        `Parabola with vertex ${vertexText}; ${rootsText}`,
        `ਸਿਖਰ ${vertexText} ਵਾਲਾ Parabola, ${rootsText}`,
      )}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={margin} y={margin} width={size} height={size} />
        </clipPath>
      </defs>
      <rect className="graph-background" x={margin} y={margin} width={size} height={size} />
      {Array.from({ length: 9 }, (_, i) => i - 4).map((tick) => (
        <g key={tick} className={tick === 0 ? "graph-axes" : "graph-grid-lines"}>
          <line x1={toX(tick * xStep)} x2={toX(tick * xStep)} y1={margin} y2={margin + size} />
          <line x1={margin} x2={margin + size} y1={toY(tick * yStep)} y2={toY(tick * yStep)} />
          {tick !== 0 && (
            <>
              <text x={toX(tick * xStep)} y={margin + size + 15} textAnchor="middle">
                {formatMinus(tick * xStep)}
              </text>
              <text x={margin - 5} y={toY(tick * yStep) + 3} textAnchor="end">
                {formatMinus(tick * yStep)}
              </text>
            </>
          )}
        </g>
      ))}
      <g clipPath={`url(#${clipId})`}>
        <path className="graph-function" fill="none" d={path} />
        <circle
          className="graph-selected"
          cx={toX(vertexX)}
          cy={toY(vertexY)}
          r={roots.length === 1 ? 7 : 5}
        />
        {roots.map(({ value }) => (
          <circle
            key={value}
            className="graph-intercept"
            cx={toX(value)}
            cy={toY(0)}
            r={roots.length === 1 ? 4 : 5}
          />
        ))}
      </g>
      <text className="axis-label" x={margin + size + 10} y={toY(0) + 3}>
        x
      </text>
      <text className="axis-label" x={toX(0)} y={margin - 10} textAnchor="middle">
        y
      </text>
      <text x={toX(0) - 8} y={toY(0) + 13}>
        0
      </text>
    </svg>
  );
}

/** `ui` — exponential / logarithmic graph with the selected point. */
function ExpLogGraph({
  base,
  mode,
  exponent,
  positive,
}: {
  base: number;
  mode: "exponential" | "logarithm";
  exponent: number;
  positive: number;
}) {
  const label = useLabel();
  const clipId = useId();
  const isExponential = mode === "exponential";
  const xUnit = Math.max(1, Math.ceil((Math.abs(exponent) + 0.5) / 4));
  const yUnit = Math.max(1, Math.ceil((positive * 1.18) / 4));
  const xRadius = 4 * xUnit;
  const yRadius = 4 * yUnit;
  const margin = 35;
  const size = 274;
  const xMin = isExponential ? -xRadius : -yRadius;
  const xMax = isExponential ? xRadius : yRadius;
  const yMin = isExponential ? -yRadius : -xRadius;
  const yMax = isExponential ? yRadius : xRadius;
  const toX = (v: number) => margin + ((v - xMin) * size) / (xMax - xMin);
  const toY = (v: number) => margin + ((yMax - v) * size) / (yMax - yMin);
  const logLimit = Math.log(yRadius) / Math.log(base);
  const from = base > 1 ? -xRadius : Math.max(-xRadius, logLimit);
  const to = base > 1 ? Math.min(xRadius, logLimit) : xRadius;
  const path = Array.from({ length: 129 }, (_, i) => {
    const t = from + ((to - from) * i) / 128;
    const value = base ** t;
    return `${i === 0 ? "M " : "L "}${toX(isExponential ? t : value)} ${toY(isExponential ? value : t)}`;
  }).join(" ");
  const pointX = isExponential ? exponent : positive;
  const pointY = isExponential ? positive : exponent;
  const xTicks = tickRange(xMin, xMax, isExponential ? xUnit : yUnit);
  const yTicks = tickRange(yMin, yMax, isExponential ? yUnit : xUnit);
  const pointText = `(${formatMinus(Number(pointX.toPrecision(6)))}, ${formatMinus(Number(pointY.toPrecision(6)))})`;
  const title = isExponential
    ? label("Exponential graph", "ਘਾਤੀ Graph")
    : label("Logarithmic graph", "ਲਘੂਗਣਕੀ Graph");
  return (
    <svg
      className="coordinate-graph"
      viewBox="0 0 344 344"
      role="img"
      aria-label={`${title}. ${label("Selected point approximately ", "ਚੁਣਿਆ ਬਿੰਦੂ ਲਗਭਗ ")}${pointText}`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={margin} y={margin} width={size} height={size} />
        </clipPath>
      </defs>
      <rect className="graph-background" x={margin} y={margin} width={size} height={size} />
      {xTicks.map((tick) => (
        <g key={tick} className={tick === 0 ? "graph-axes" : "graph-grid-lines"}>
          <line x1={toX(tick)} x2={toX(tick)} y1={margin} y2={margin + size} />
          {tick !== 0 && (
            <text x={toX(tick)} y={margin + size + 15} textAnchor="middle">
              {formatMinus(tick)}
            </text>
          )}
        </g>
      ))}
      {yTicks.map((tick) => (
        <g key={tick} className={tick === 0 ? "graph-axes" : "graph-grid-lines"}>
          <line x1={margin} x2={margin + size} y1={toY(tick)} y2={toY(tick)} />
          {tick !== 0 && (
            <text x={margin - 5} y={toY(tick) + 3} textAnchor="end">
              {formatMinus(tick)}
            </text>
          )}
        </g>
      ))}
      <g clipPath={`url(#${clipId})`}>
        <path className="graph-function" fill="none" d={path} />
        <path
          className="graph-rise-run"
          d={`M ${toX(0)} ${toY(pointY)} H ${toX(pointX)} V ${toY(0)}`}
        />
        <circle className="graph-selected" cx={toX(pointX)} cy={toY(pointY)} r={5} />
      </g>
      <text className="axis-label" x={margin + size + 10} y={toY(0) + 3}>
        x
      </text>
      <text className="axis-label" x={toX(0)} y={margin - 10} textAnchor="middle">
        y
      </text>
      <text x={toX(0) - 10} y={toY(0) + 13}>
        0
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Main renderer (`bi`)                                                */
/* ------------------------------------------------------------------ */

/**
 * Renders a lesson's diagram by `kind`. Returns null for kinds whose
 * model computation fails (out-of-range inputs), exactly as the bundle
 * does — the lesson page then shows no diagram for that lesson.
 */
export function Diagram({ diagram }: { diagram: DiagramData }) {
  const { state } = useAcademy();
  const label = useLabel();
  switch (diagram.kind) {
    case "add":
    case "subtract":
      return <CounterVisual operation={diagram.kind} a={diagram.a} b={diagram.b} />;
    case "count":
      return (
        <div
          className="count-figure"
          role="img"
          aria-label={label(`${diagram.amount} numbered dots`, `${diagram.amount} ਗਿਣੇ ਬਿੰਦੂ`)}
        >
          {Array.from({ length: diagram.amount }, (_, i) => (
            <span key={i}>
              <i />
              {i + 1}
            </span>
          ))}
        </div>
      );
    case "groups":
      return (
        <div
          className="groups-figure"
          role="img"
          aria-label={label(
            `${diagram.groups} equal groups of ${diagram.size}, ${diagram.groups * diagram.size} total`,
            `${diagram.size} ਵਾਲੇ ${diagram.groups} ਬਰਾਬਰ ਸਮੂਹ, ਕੁੱਲ ${diagram.groups * diagram.size}`,
          )}
        >
          {Array.from({ length: diagram.groups }, (_, i) => (
            <div key={i} className={diagram.direction === "divide" ? "bowl" : "array-row"}>
              <Dots count={diagram.size} />
            </div>
          ))}
        </div>
      );
    case "flow":
      return (
        <ol className="flow-figure">
          {diagram.nodes.map((node) => (
            <li key={node.en}>
              {diagram.nodes.indexOf(node) > 0 && <ArrowRight size={18} aria-hidden="true" />}
              <span lang={state.reading === "en" ? "en" : "pa"}>
                {state.reading === "en" ? node.en : node.pa}
              </span>
            </li>
          ))}
        </ol>
      );
    case "fraction":
      return <FractionBar numerator={diagram.numerator} denominator={diagram.denominator} />;
    case "fraction-operation":
      return (
        <FractionCalc operator={diagram.operator} first={diagram.first} second={diagram.second} />
      );
    case "decimal-addition": {
      const model = addDecimals(diagram.first, diagram.second);
      return model ? (
        <DecimalChart left={model.left} right={model.right} result={model.sum} />
      ) : null;
    }
    case "decimal-product": {
      const model = calculateDecimals("multiply", diagram.first, diagram.second);
      return model?.operator === "multiply" ? <DecimalProduct product={model} /> : null;
    }
    case "decimal-quotient": {
      const model = calculateDecimals("divide", diagram.first, diagram.second);
      return model?.operator === "divide" ? <DecimalQuotient model={model} /> : null;
    }
    case "rate":
      return (
        <RateTable
          mode={diagram.mode}
          quantity={diagram.quantity}
          units={diagram.units}
          target={diagram.target}
        />
      );
    case "percentage":
      return <PercentageGrid rate={diagram.rate} />;
    case "ratio":
      return <RatioStrip first={diagram.first} second={diagram.second} />;
    case "signed": {
      const model = signedCalc(diagram.operation, diagram.first, diagram.second);
      return model ? (
        <SignedNumberLine start={diagram.first} movement={model.movement} result={model.result} />
      ) : null;
    }
    case "power": {
      const result = powerValue(diagram.base, diagram.exponent);
      return result !== null ? (
        <PowerDiagram base={diagram.base} exponent={diagram.exponent} result={result} />
      ) : null;
    }
    case "root":
      return <RootDiagram radicand={diagram.radicand} />;
    case "inequality": {
      const solution = solveInequality(
        diagram.coefficient,
        diagram.offset,
        diagram.relation,
        diagram.total,
      );
      return solution ? <InequalityDiagram solution={solution} /> : null;
    }
    case "linear-graph":
      return (
        <LinearGraph slope={diagram.slope} intercept={diagram.intercept} x={diagram.x} />
      );
    case "system": {
      const solution = solveSystem(diagram.first, diagram.second);
      return solution ? (
        <SystemGraph first={diagram.first} second={diagram.second} solution={solution} />
      ) : null;
    }
    case "polynomial": {
      const result = combinePolynomials(diagram.first, diagram.second, diagram.operation);
      return result ? (
        <PolynomialTable
          first={diagram.first}
          second={diagram.second}
          result={result}
          operation={diagram.operation}
        />
      ) : null;
    }
    case "binomial-product":
      return <BinomialGrid first={diagram.first} second={diagram.second} />;
    case "quadratic":
      return <QuadraticGraph coefficients={diagram.coefficients} />;
    case "inverse-function":
      return (
        <ExpLogGraph
          base={diagram.base}
          mode={diagram.mode}
          exponent={diagram.exponent}
          positive={diagram.positive}
        />
      );
    case "balance":
      return (
        <Balance coefficient={diagram.coefficient} constant={diagram.constant} total={diagram.total} />
      );
    case "types":
      return (
        <dl className="type-figure" lang="en">
          {diagram.entries.map(([value, type]) => (
            <div key={value}>
              <dt>
                <code>{value}</code>
              </dt>
              <dd>
                <code>{type}</code>
              </dd>
            </div>
          ))}
        </dl>
      );
    case "binding":
      return (
        <div className="flow-figure binding-figure">
          <span>
            <code>{diagram.name}</code>
            <ArrowRight size={16} />
            <b>{diagram.before}</b>
          </span>
          <span>
            <code>{diagram.name}</code>
            <ArrowRight size={16} />
            <b>{diagram.after}</b>
          </span>
        </div>
      );
    case "svg":
      return (
        <div
          className="lesson-visual"
          role="img"
          aria-label={diagram.alt || "Diagram"}
          dangerouslySetInnerHTML={{ __html: diagram.svg }}
        />
      );
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Shared with MathLab — the same visuals, reused by the lab tools.    */
/* ------------------------------------------------------------------ */

export {
  FractionBar,
  Balance,
  CounterVisual,
  FractionArea,
  FractionCalc,
  DecimalChart,
  DecimalProduct,
  DecimalQuotient,
  decimalOrFraction,
  TruncationNote,
  RateTable,
  PercentageGrid,
  RatioStrip,
  SignedNumberLine,
  PowerDiagram,
  RootDiagram,
  InequalityDiagram,
  LinearGraph,
  SystemGraph,
  PolynomialTable,
  BinomialGrid,
  QuadraticGraph,
  ExpLogGraph,
};
