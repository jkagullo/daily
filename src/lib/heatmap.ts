// Heatmap grid math, shared by the panel and the PNG export.
import { addDays, toDateKey } from "./date";
import type { DaySummary } from "./db";

export const HEATMAP_WEEKS = 20;

/** Done-count cutoffs for levels 2–4, taken from the quartiles of your own days with something done. */
export type HeatThresholds = [number, number, number];

export function heatThresholds(summaries: DaySummary[]): HeatThresholds {
  const counts = summaries.map((s) => s.done).filter((n) => n > 0).sort((a, b) => a - b);
  if (counts.length === 0) return [1, 1, 1];
  const at = (p: number) => counts[Math.max(0, Math.ceil(p * counts.length) - 1)];
  return [at(0.25), at(0.5), at(0.75)];
}

/**
 * 0 = nothing done, 1–4 = how many tasks you finished relative to your own usual days (GitHub-style).
 * A fully completed day is never lighter than level 2, so a small-but-perfect day still reads as a win.
 */
export function heatLevel(s: DaySummary | undefined, t: HeatThresholds = [1, 1, 1]): number {
  if (!s || s.total === 0 || s.done === 0) return 0;
  const byCount = Math.min(4, 1 + t.filter((cut) => s.done >= cut).length);
  return s.done === s.total ? Math.max(2, byCount) : byCount;
}

/** First day shown: the Sunday (weeks-1) weeks before this week's Sunday. */
export function heatmapStart(today: Date, weeks = HEATMAP_WEEKS): Date {
  return addDays(today, -today.getDay() - (weeks - 1) * 7);
}

export interface HeatCell {
  key: string;
  date: Date;
  future: boolean;
  level: number;
  summary: DaySummary | undefined;
}

/** weeks × 7 cells, column-major (Sun→Sat), with days after today marked future. */
export function buildCells(today: Date, summaries: DaySummary[], weeks: number): HeatCell[] {
  const byDate = new Map(summaries.map((s) => [s.date, s]));
  const start = heatmapStart(today, weeks);
  const startKey = toDateKey(start);
  const thresholds = heatThresholds(summaries.filter((s) => s.date >= startKey));
  const todayKey = toDateKey(today);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const date = addDays(start, i);
    const key = toDateKey(date);
    const summary = byDate.get(key);
    return { key, date, future: key > todayKey, level: heatLevel(summary, thresholds), summary };
  });
}
