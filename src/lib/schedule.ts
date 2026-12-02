import type { Recurrence } from "@/db/schema";
import { addDays, eachDay } from "./dates";
import { PLAN_END, PLAN_START, RANKING_SUNDAYS } from "./constants";

/** Due dates a template produces over the plan period. `event` templates never produce instances. */
export function dueDatesFor(t: { recurrence: Recurrence; dueDate?: string | null; startDate?: string | null; endDate?: string | null }): string[] {
  const from = t.startDate || PLAN_START;
  const to = t.endDate || PLAN_END;
  switch (t.recurrence) {
    case "once":
      return t.dueDate ? [t.dueDate] : [];
    case "daily":
      return eachDay(from, to);
    case "weekly_sunday":
      return RANKING_SUNDAYS.filter((d) => d >= from && d <= to);
    case "weekly_saturday":
      return RANKING_SUNDAYS.map((d) => addDays(d, -1)).filter((d) => d >= from && d <= to);
    case "monday_after_sunday":
      return RANKING_SUNDAYS.map((d) => addDays(d, 1)).filter((d) => d >= from && d <= to);
    default:
      return [];
  }
}
