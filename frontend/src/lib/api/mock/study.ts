import { defineMock, type MockServerRequest } from "@alova/mock";
import { documents, protectedMock, result, failure } from "./library";
import {
  day,
  masteryLabels,
  type ReviewInput,
  type LogEntry,
  type ReviewState,
} from "../study-types";
const timezone = "Asia/Shanghai";
const history = new Map<string, LogEntry[]>();
const missing = () => failure(404, "not_found", "文档不存在");
function paginate<T>(items: T[], query: MockServerRequest["query"]) {
  const page = Number(query.page ?? 1),
    pageSize = Number(query.pageSize ?? 20);
  return {
    page,
    pageSize,
    total: items.length,
    items: items.slice((page - 1) * pageSize, page * pageSize),
  };
}
function update(complete: boolean) {
  return protectedMock(({ data, params }) => {
    const d = documents.get(params.id);
    if (!d) return missing();
    const { mastery, reviewVersion } = data as ReviewInput;
    if (!Object.keys(masteryLabels).includes(mastery))
      return failure(422, "validation_failed", "掌握度无效");
    const now = new Date(),
      today = day(now, timezone),
      logs = history.get(d.id) ?? [];
    if (complete && logs[0]?.reviewDay === today)
      return failure(409, "already_reviewed", "今天已完成复习");
    if (reviewVersion !== d.reviewVersion)
      return failure(409, "version_conflict", "版本变化", d.reviewVersion);
    const review: ReviewState = {
      mastery,
      reviewVersion: reviewVersion + 1,
      reviewStep: d.reviewStep,
      lastReviewAt: d.lastReviewAt,
      nextReviewAt: d.nextReviewAt,
    };
    if (!complete) {
      Object.assign(d, review);
      return result(200, review);
    }
    if (day(d.nextReviewAt, timezone) > today) return failure(409, "not_due", "尚未到期");
    const intervalDays = [1, 3, 7, 15][d.reviewStep],
      next = new Date(today + "T00:00:00+08:00");
    next.setUTCDate(next.getUTCDate() + intervalDays);
    review.reviewStep = Math.min(3, d.reviewStep + 1);
    review.nextReviewAt = next.toISOString();
    review.lastReviewAt = now.toISOString();
    const log = {
      id: crypto.randomUUID(),
      documentId: d.id,
      reviewDay: today,
      reviewedAt: review.lastReviewAt,
      mastery,
      intervalDays,
      stepAfter: review.reviewStep,
      nextReviewAt: review.nextReviewAt,
    };
    history.set(d.id, [log, ...logs]);
    Object.assign(d, review);
    return result(201, { review, log });
  });
}
export default defineMock({
  "[GET]/reviews/due": protectedMock(({ query }) => {
    const today = day(new Date(), timezone);
    const rows = [...documents.values()]
      .filter((d) => day(d.nextReviewAt, timezone) <= today)
      .sort((a, b) => a.nextReviewAt.localeCompare(b.nextReviewAt) || a.id.localeCompare(b.id))
      .map(({ content: _, ...d }) => ({ ...d, overdue: day(d.nextReviewAt, timezone) < today }));
    return {
      ...paginate(rows, query),
      today,
      timezone,
      overdueCount: rows.filter((d) => d.overdue).length,
    };
  }),
  "[PUT]/documents/{id}/mastery": update(false),
  "[POST]/documents/{id}/reviews": update(true),
  "[GET]/documents/{id}/reviews": protectedMock(({ params, query }) =>
    documents.has(params.id) ? paginate(history.get(params.id) ?? [], query) : missing()
  ),
});
