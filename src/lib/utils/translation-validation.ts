/** An answer that breaks the requested format. The message says what to fix, for the log and for the model. */
export class TranslationValidationError extends Error {
  constructor(summary: string, problems: string[], /** Entries that passed and need no retry. */ public valid: Record<string, string> = {}) {
    const listed = problems.slice(0, 50).map(problem => `\n- ${problem}`).join("");
    const rest = problems.length > 50 ? `\n- and ${problems.length - 50} more` : "";
    super(`Invalid translation response schema (${summary})${listed}${rest}`);
  }
}

// A percent sign after a number and before a word ("5%damage") is plain text.
const CODES = /%%|(?:(?<!\d)|(?!%[sdif][a-z]))%(?:\d+\$)?(?:\.\d+)?[sdif]|\$\d+|\{\d+\}|§[\da-fk-orx]/gi;
const codes = (text: string) => text.match(CODES) ?? [];
const quote = (text: string) => JSON.stringify(text.length > 300 ? `${text.slice(0, 300)}…` : text);

/** Why a translated value cannot replace its source, or undefined if it can. */
function valueProblem(source: string, value: unknown): string | undefined {
  if (typeof value !== "string") return `must be a string, but was ${value === null ? "null" : Array.isArray(value) ? "an array" : typeof value}`;
  if (source.trim() && !value.trim()) return "is empty; translate it";
  const expected = codes(source);
  const actual = codes(value);
  if ([...expected].sort().join("\0") !== [...actual].sort().join("\0")) {
    return `must contain exactly these codes: ${expected.join(" ") || "(none)"}; it had: ${actual.join(" ") || "(none)"}`;
  }
  // Word order may move numbered placeholders and colours, but unnumbered ones are filled in sequence.
  const sequence = (list: string[]) => list.filter(code => /^%[.\d]*[sdif]$/i.test(code)).join(" ");
  if (sequence(expected) !== sequence(actual)) return `must keep these codes in this order: ${sequence(expected)}`;
}

/** Accept only the exact key:value object requested from the model. */
export function validateTranslation(source: Record<string, string>, answer: unknown): Record<string, string> {
  if (!answer || typeof answer !== "object" || Array.isArray(answer)) {
    throw new Error("Translation response must be a JSON object");
  }
  const translated = answer as Record<string, unknown>;
  const missing: string[] = [], notText: string[] = [], changed: string[] = [], problems: string[] = [];
  const valid: Record<string, string> = {};
  for (const [key, text] of Object.entries(source)) {
    if (!Object.hasOwn(translated, key)) {
      missing.push(key);
      problems.push(`${quote(key)}: missing; translate ${quote(text)}`);
      continue;
    }
    const value = translated[key];
    const problem = valueProblem(text, value);
    if (!problem) {
      valid[key] = value as string;
      continue;
    }
    (typeof value === "string" ? changed : notText).push(key);
    problems.push(`${quote(key)}: ${problem}. Source: ${quote(text)}${typeof value === "string" ? `. Your answer: ${quote(value)}` : ""}`);
  }
  const extra = Object.keys(translated).filter(key => !Object.hasOwn(source, key));
  problems.push(...extra.map(key => `${quote(key)}: not in the input; remove it`));
  if (!problems.length) return translated as Record<string, string>;

  const names = (keys: string[]) => keys.slice(0, 20).join(", ") + (keys.length > 20 ? ", …" : "");
  throw new TranslationValidationError([
    missing.length || extra.length ? "keys do not match input" : "",
    missing.length ? `missing: ${names(missing)}` : "",
    extra.length ? `extra: ${names(extra)}` : "",
    notText.length ? `values must be strings: ${names(notText)}` : "",
    changed.length ? `values do not match their source: ${names(changed)}` : "",
  ].filter(Boolean).join("; "), problems, valid);
}
