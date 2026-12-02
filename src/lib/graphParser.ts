/**
 * Graph Lab function parser — strict recursive-descent parser over an
 * explicit AST, evaluated by a small interpreter (FIX-PLANS-P0-P1.md §P0-1).
 *
 * Phase 2 replacement for the old dynamic-function implementation: there
 * is no eval, no dynamic function construction, and no string-to-code step
 * anywhere.
 * Identifiers are matched as whole tokens, so the old `exp(` word-boundary
 * failure mode (`sexp(x)` / `myexp(x)` being textually rewritten) cannot
 * recur — there is no textual substitution step at all.
 *
 * Grammar:
 *   expr   := term ( ("+" | "-") term )*
 *   term   := factor ( ("*" | "/") factor )*
 *   factor := ("-" | "+") factor | power
 *   power  := primary ( "^" factor )?          // right-associative; exponent may be signed
 *   primary:= number | "x" | "pi" | "e" | func "(" expr ")" | "(" expr ")"
 *   func   := "sin" | "cos" | "tan" | "sqrt" | "abs" | "exp" | "ln" | "log"
 *
 * Precedence matches JavaScript: unary minus binds looser than `^`, so
 * `-x^2` is `-(x^2)` and `(-x)^2` needs the brackets.
 *
 * Deliberately NOT supported (parse errors, as before): implicit
 * multiplication (`2x`, `2(x)`), the comma operator, superscript `²`,
 * any identifier other than `x`, `pi`, `e` and the eight functions,
 * `log` with a base argument (`log` is `Math.log10`, `ln` is `Math.log`).
 *
 * Interface (unchanged shape from the bundle's `Gp`):
 *   parseGraphFunction(text) -> { fn, expr } | { error }
 * where `expr` is the trimmed input string and `error` is now a stable
 * code (the render site in MathLab.tsx looks the EN/PA strings up in
 * GRAPH_ERROR_MESSAGES). The four English strings are verbatim from the
 * old implementation. The four Punjabi strings are plan drafts (manual
 * translations, owner to confirm) — see FIX-PLANS-P0-P1.md §P1-5.
 */

export type GraphErrorCode = "empty" | "invalid" | "not-a-number" | "unreadable";

export const GRAPH_ERROR_MESSAGES: Record<GraphErrorCode, { en: string; pa: string }> = {
  empty: {
    en: "Type a function, for example x^2.",
    pa: "ਕੋਈ Function ਲਿਖੋ, ਜਿਵੇਂ x^2।",
  },
  invalid: {
    en: "Use x, numbers, + - * / ^ ( ) and sin cos tan sqrt abs exp ln log pi e. Write 2*x, not 2x.",
    pa: "x, ਅੰਕ, + - * / ^ ( ) ਅਤੇ sin cos tan sqrt abs exp ln log pi e ਵਰਤੋ। 2x ਨਹੀਂ, 2*x ਲਿਖੋ।",
  },
  "not-a-number": {
    en: "That did not give a number.",
    pa: "ਇਸ ਤੋਂ ਕੋਈ ਅੰਕ ਨਹੀਂ ਮਿਲਿਆ।",
  },
  unreadable: {
    en: "That function could not be read. Check the brackets and write 2*x, not 2x.",
    pa: "ਇਹ Function ਪੜ੍ਹਿਆ ਨਹੀਂ ਗਿਆ। ਕੋਸ਼ਟਕ ਜਾਂਚੋ ਅਤੇ 2x ਨਹੀਂ, 2*x ਲਿਖੋ।",
  },
};

export type GraphParseResult =
  | { fn: (x: number) => number; expr: string; error?: undefined }
  | { fn?: undefined; expr?: undefined; error: GraphErrorCode };

const FNS: Record<string, (x: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
};

type Token =
  | { t: "num"; v: number }
  | { t: "x" }
  | { t: "fn"; v: string }
  | { t: "+" | "-" | "*" | "/" | "^" | "(" | ")" | "," };

type AstNode =
  | { k: "num"; v: number }
  | { k: "x" }
  | { k: "neg"; a: AstNode }
  | { k: "bin"; op: "+" | "-" | "*" | "/" | "^"; a: AstNode; b: AstNode }
  | { k: "fn"; v: string; a: AstNode };

export function parseGraphFunction(text: string): GraphParseResult {
  const s = String(text || "").trim();
  if (!s) return { error: "empty" };

  const toks: Token[] = [];
  let i = 0;
  const isDigit = (c: string) => c >= "0" && c <= "9";
  const isLower = (c: string) => c >= "a" && c <= "z";
  while (i < s.length) {
    const c = s[i];
    if (c === " " || c === "\t") {
      i++;
      continue;
    }
    if (isDigit(c) || (c === "." && isDigit(s[i + 1] || ""))) {
      let j = i;
      let dot = false;
      let exp = false;
      while (j < s.length) {
        const d = s[j];
        if (isDigit(d)) {
          j++;
          continue;
        }
        if (d === "." && !dot && !exp) {
          dot = true;
          j++;
          continue;
        }
        if ((d === "e" || d === "E") && !exp) {
          let k = j + 1;
          if (s[k] === "+" || s[k] === "-") k++;
          if (isDigit(s[k] || "")) {
            exp = true;
            j = k;
            continue;
          }
        }
        break;
      }
      toks.push({ t: "num", v: Number(s.slice(i, j)) });
      i = j;
      continue;
    }
    if (isLower(c)) {
      let j = i;
      while (j < s.length && isLower(s[j])) j++;
      const w = s.slice(i, j);
      if (w === "x") {
        toks.push({ t: "x" });
        i = j;
        continue;
      }
      if (w === "pi") {
        toks.push({ t: "num", v: Math.PI });
        i = j;
        continue;
      }
      if (w === "e") {
        toks.push({ t: "num", v: Math.E });
        i = j;
        continue;
      }
      if (FNS[w] !== undefined) {
        let k = j;
        while (k < s.length && (s[k] === " " || s[k] === "\t")) k++;
        if (s[k] === "(") {
          toks.push({ t: "fn", v: w });
          i = j;
          continue;
        }
      }
      return { error: "invalid" };
    }
    if ("+-*/^(),".includes(c)) {
      toks.push({ t: c as "+" | "-" | "*" | "/" | "^" | "(" | ")" | "," });
      i++;
      continue;
    }
    return { error: "invalid" };
  }

  let p = 0;
  const peek = (): Token | undefined => toks[p];
  const next = (): Token | undefined => toks[p++];
  function parseExpr(): AstNode {
    let n = parseTerm();
    for (;;) {
      const t = peek();
      if (!t || (t.t !== "+" && t.t !== "-")) return n;
      next();
      n = { k: "bin", op: t.t, a: n, b: parseTerm() };
    }
  }
  function parseTerm(): AstNode {
    let n = parseFactor();
    for (;;) {
      const t = peek();
      if (!t || (t.t !== "*" && t.t !== "/")) return n;
      next();
      n = { k: "bin", op: t.t, a: n, b: parseFactor() };
    }
  }
  function parseFactor(): AstNode {
    const t = peek();
    if (t && (t.t === "+" || t.t === "-")) {
      next();
      const n = parseFactor();
      return t.t === "-" ? { k: "neg", a: n } : n;
    }
    return parsePower();
  }
  function parsePower(): AstNode {
    const b = parsePrimary();
    if (peek() && peek()?.t === "^") {
      next();
      return { k: "bin", op: "^", a: b, b: parseFactor() };
    }
    return b;
  }
  function parsePrimary(): AstNode {
    const t = next();
    if (!t) throw 0;
    if (t.t === "num") return { k: "num", v: t.v };
    if (t.t === "x") return { k: "x" };
    if (t.t === "fn") {
      const o = next();
      if (!o || o.t !== "(") throw 0;
      const n = parseExpr();
      const c = next();
      if (!c || c.t !== ")") throw 0;
      return { k: "fn", v: t.v, a: n };
    }
    if (t.t === "(") {
      const n = parseExpr();
      const c = next();
      if (!c || c.t !== ")") throw 0;
      return n;
    }
    throw 0;
  }

  let ast: AstNode;
  try {
    ast = parseExpr();
    if (p !== toks.length) throw 0;
  } catch {
    return { error: "unreadable" };
  }

  function ev(n: AstNode, x: number): number {
    switch (n.k) {
      case "num":
        return n.v;
      case "x":
        return x;
      case "neg":
        return -ev(n.a, x);
      case "bin": {
        const l = ev(n.a, x);
        const r = ev(n.b, x);
        if (n.op === "+") return l + r;
        if (n.op === "-") return l - r;
        if (n.op === "*") return l * r;
        if (n.op === "/") return l / r;
        return Math.pow(l, r);
      }
      case "fn":
        return FNS[n.v](ev(n.a, x));
    }
  }

  const y = ev(ast, 0);
  if (typeof y !== "number") return { error: "not-a-number" };
  return { fn: (x: number) => ev(ast, x), expr: s };
}
