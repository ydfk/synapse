import { alovaInstance as api } from "..";
import type { ReviewState, ReviewInput, LogEntry, Due, Page, Completion } from "../study-types";
export const listDue = (page = 1, pageSize = 20) =>
  api.Get<Due>("/reviews/due", { params: { page, pageSize } });
export const setMastery = (id: string, input: ReviewInput) =>
  api.Put<ReviewState>("/documents/" + id + "/mastery", input);
export const completeReview = (id: string, input: ReviewInput) =>
  api.Post<Completion>("/documents/" + id + "/reviews", input);
export const listReviews = (id: string, page = 1, pageSize = 20) =>
  api.Get<Page<LogEntry>>("/documents/" + id + "/reviews", { params: { page, pageSize } });
