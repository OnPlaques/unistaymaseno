// Understanding Kenyan student shorthand for money: "20k per sem", "ksh 6,000 pm", "5k-8k", "around 15000", "bob 7k".
// Pure functions (no Deno or network), so they are easy to test.

export type Period = "semester" | "month" | null;
export type Budget = { max: number | null; min: number | null; period: Period };

/** A semester is about four months. Used only to compare a monthly rent with a per-semester budget. */
export const MONTHS_PER_SEMESTER = 4;

const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(k|thousand|000)?`;
const TOKEN = new RegExp(String.raw`(?:(?:ksh|kshs|kes|sh|bob)\.?\s*)?${NUM}`, "gi");

function toAmount(num: string, suffix?: string): number {
  const n = Number(num.replace(/,/g, ""));
  if (!Number.isFinite(n)) return NaN;
  if (!suffix) return n;
  return /^k|thousand/i.test(suffix) ? n * 1000 : n * 1000; // "000" suffix, as in "20 000"
}

export function detectPeriod(s: string): Period {
  if (/(per|a|\/|each|every)\s*(sem|semester)\b|\bsemester\b|\bsem\b|\bpsem\b/.test(s)) return "semester";
  if (/(per|a|\/|each|every)\s*(month|mo|mth)\b|\bmonthly\b|\bmonth\b|\bpm\b|\bp\.m\b|\bper\s*m\b/.test(s)) return "month";
  return null;
}

export function parseBudget(message: string): Budget {
  const s = message.toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ");
  const period = detectPeriod(s);
  // Collect amounts that look like money: written with k/thousand, a currency word, or at least 1,000.
  const found: { v: number; at: number; end: number }[] = [];
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(s))) {
    const whole = m[0], hasCur = /^(ksh|kshs|kes|sh|bob)/i.test(whole);
    const v = toAmount(m[1], m[2]);
    if (!Number.isFinite(v)) continue;
    const real = m[2] ? true : hasCur ? v >= 500 : v >= 1000;
    if (!real || v < 500 || v > 1_000_000) continue;
    found.push({ v, at: m.index, end: m.index + whole.length });
  }
  if (!found.length) return { max: null, min: null, period };
  const before = (i: number) => s.slice(Math.max(0, i - 18), i);
  const first = found[0];
  // Range: "5k-8k", "5k to 8k", "between 5000 and 8000".
  if (found.length >= 2) {
    const gap = s.slice(found[0].end, found[1].at);
    if (/^\s*(-|–|to|and|up to)\s*$/.test(gap)) {
      const [a, b] = [found[0].v, found[1].v].sort((x, y) => x - y);
      return { min: a, max: b, period };
    }
  }
  const pre = before(first.at);
  if (/(above|over|more than|at least|from|starting)\s*$/.test(pre)) return { max: null, min: first.v, period };
  const approx = /(around|about|approx|approximately|roughly|~)\s*$/.test(pre);
  return { max: approx ? Math.round(first.v * 1.15) : first.v, min: null, period };
}

/** Is a listing within the budget? Rents are compared in the same period: monthly rents are treated as
 *  four months per semester when the student speaks in semesters (and the reverse). */
export function withinBudget(rent: number, listingPeriod: string | null | undefined, b: Budget): boolean {
  if (b.max == null && b.min == null) return true;
  const isSem = /^sem/i.test(String(listingPeriod ?? ""));
  let r = rent;
  if (b.period === "semester" && !isSem) r = rent * MONTHS_PER_SEMESTER;
  if (b.period === "month" && isSem) r = rent / MONTHS_PER_SEMESTER;
  if (b.max != null && r > b.max) return false;
  if (b.min != null && r < b.min) return false;
  return true;
}

export const periodWord = (p: Period) => (p === "semester" ? " per semester" : p === "month" ? " per month" : "");
