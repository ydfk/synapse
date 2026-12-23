import type { ReviewState, LogEntry } from "./library-types";
export type {
  ReviewState,
  ReviewInput,
  LogEntry,
  Due,
  Page,
  Mastery,
  Summary,
} from "./library-types";
export type Completion = { review: ReviewState; log: LogEntry };
export function day(value: string | Date, timezone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
export const masteryLabels = { unlearned: "未学习", fuzzy: "模糊", mastered: "已掌握" };
