import type { PostingCheckItem } from "../types.ts";

interface DollarToken {
  raw: string;
  value: number;
  index: number;
}

const DOLLAR_TOKEN_REGEX =
  /\$\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?:\s*([kK])\b)?/g;

const RANGE_PAIR_REGEX =
  /(\$\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?(?:\s*[kK]\b)?)\s*(?:to|-|–|—|and)\s*(\$\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?(?:\s*[kK]\b)?)/gi;

function parseDollarValue(numPart: string, decimalPart?: string, kSuffix?: string): number {
  const cleaned = numPart.replace(/,/g, "");
  const base = Number(decimalPart ? `${cleaned}.${decimalPart}` : cleaned);
  if (Number.isNaN(base)) return 0;
  return kSuffix ? base * 1000 : base;
}

function extractDollarValueFromRaw(raw: string): number {
  const match = /\$\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?:\s*([kK])\b)?/.exec(raw);
  if (!match) return 0;
  return parseDollarValue(match[1], match[2], match[3]);
}

function formatDollarAmount(amount: number): string {
  if (Number.isInteger(amount)) {
    return `$${amount.toLocaleString("en-CA")}`;
  }
  return `$${amount.toLocaleString("en-CA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function runPlainCodePostingChecks(postingText: string): PostingCheckItem[] {
  const normalized = postingText.replace(/\r\n/g, "\n");
  const items: PostingCheckItem[] = [];

  const tokens: DollarToken[] = [];
  let tokenMatch: RegExpExecArray | null;
  const tokenRegex = new RegExp(DOLLAR_TOKEN_REGEX.source, "g");
  while ((tokenMatch = tokenRegex.exec(normalized)) !== null) {
    tokens.push({
      raw: tokenMatch[0],
      value: parseDollarValue(tokenMatch[1], tokenMatch[2], tokenMatch[3]),
      index: tokenMatch.index,
    });
  }

  if (tokens.length === 0) {
    items.push({
      rule: "No pay or pay range",
      result: "ISSUE",
      quote: "Not found",
      explanation:
        "No dollar amount or compensation range was found in the posting.",
      source: "code",
    });
    return items;
  }

  // Check for pay ranges where upper <= $200,000 and gap > $50,000
  let rangeMatch: RegExpExecArray | null;
  const rangeRegex = new RegExp(RANGE_PAIR_REGEX.source, "gi");
  let foundRange = false;
  let rangeIssueFound = false;

  while ((rangeMatch = rangeRegex.exec(normalized)) !== null) {
    foundRange = true;
    const rawPair = rangeMatch[0];
    const firstVal = extractDollarValueFromRaw(rangeMatch[1]);
    const secondVal = extractDollarValueFromRaw(rangeMatch[2]);
    const low = Math.min(firstVal, secondVal);
    const high = Math.max(firstVal, secondVal);
    const gap = high - low;

    if (high <= 200000 && gap > 50000) {
      rangeIssueFound = true;
      items.push({
        rule: `Pay range is ${formatDollarAmount(gap)} wide (maximum $50,000)`,
        result: "ISSUE",
        quote: rawPair,
        explanation:
          "For expected compensation up to $200,000, the Ontario ESA range width cannot exceed $50,000.",
        source: "code",
      });
    }
  }

  if (!rangeIssueFound) {
    items.push({
      rule: "Pay or pay range",
      result: "OK",
      quote: foundRange
        ? normalized.match(RANGE_PAIR_REGEX)?.[0] ?? tokens[0].raw
        : tokens[0].raw,
      explanation: foundRange
        ? "Pay range is stated and within the $50,000 width limit."
        : "Expected pay is stated in the posting.",
      source: "code",
    });
  }

  // Check pay period wording
  const lower = normalized.toLowerCase();
  const hasPayPeriod =
    lower.includes("per year") ||
    lower.includes("per hour") ||
    lower.includes("annual") ||
    lower.includes("/hr");

  if (!hasPayPeriod) {
    items.push({
      rule: "State the pay period",
      result: "SUGGESTION",
      quote: foundRange
        ? normalized.match(RANGE_PAIR_REGEX)?.[0] ?? tokens[0].raw
        : tokens[0].raw,
      explanation:
        'Compensation is listed without "per year", "per hour", "annual", or "/hr".',
      source: "code",
    });
  }

  return items;
}

export function verifyPostingQuotes(
  rawChecks: unknown,
  postingText: string
): PostingCheckItem[] {
  const normalizedPosting = postingText.replace(/\r\n/g, "\n");
  const list = Array.isArray(rawChecks) ? rawChecks : [];

  return list.map((entry) => {
    const row = (typeof entry === "object" && entry !== null ? entry : {}) as Record<
      string,
      unknown
    >;
    const rule = typeof row.rule === "string" ? row.rule.trim() : "Posting rule";
    const result = row.result === "OK" || row.result === "ISSUE" ? row.result : "ISSUE";
    const rawQuote =
      typeof row.quote === "string"
        ? row.quote.replace(/\r\n/g, "\n").trim()
        : "";
    const explanation =
      typeof row.explanation === "string" ? row.explanation.trim() : "";

    if (/^not found\.?$/i.test(rawQuote)) {
      return {
        rule,
        result,
        quote: "Not found",
        explanation,
        source: "ai" as const,
        quoteRemoved: false,
      };
    }

    const existsInPosting =
      rawQuote.length > 0 && normalizedPosting.includes(rawQuote);

    if (!existsInPosting) {
      return {
        rule,
        result,
        quote: "Quote not found - ignored",
        explanation,
        source: "ai" as const,
        quoteRemoved: true,
      };
    }

    return {
      rule,
      result,
      quote: rawQuote,
      explanation,
      source: "ai" as const,
      quoteRemoved: false,
    };
  });
}
