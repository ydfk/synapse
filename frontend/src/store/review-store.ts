import { create } from "zustand";
import { useEffect } from "react";
import { listDue, setMastery, completeReview } from "@/lib/api/methods/study";
import { day, type Due, type ReviewInput, type ReviewState } from "@/lib/api/study-types";
import { useWorkspace } from "./workspace-store";
import { useSession } from "./session-store";
import { ApiError } from "@/lib/api/transport";
import { getDocument } from "@/lib/api/methods/library";
const initial: Due = {
  items: [],
  total: 0,
  overdueCount: 0,
  page: 1,
  pageSize: 20,
  today: "",
  timezone: "Asia/Shanghai",
};
export const useReview = create<Due & { pendingIds: string[]; error: string; loading: boolean }>(
  () => ({ ...initial, pendingIds: [], error: "", loading: false })
);
const get = useReview.getState,
  set = useReview.setState;
let request = 0,
  session = 0;
useSession.subscribe((s, p) => {
  if (s.profile?.id !== p.profile?.id) {
    session++;
    request++;
    set({ ...initial, pendingIds: [], error: "", loading: false });
  }
});
export async function loadDue(page = get().page): Promise<void> {
  const n = ++request;
  set({ loading: true, error: "" });
  try {
    const result = await listDue(page).send();
    if (n !== request) return;
    if (page > 1 && !result.items.length)
      return loadDue(Math.max(1, Math.ceil(result.total / result.pageSize)));
    set({ ...result, loading: false });
  } catch (e) {
    if (n === request) set({ loading: false, error: e instanceof Error ? e.message : "加载失败" });
  }
}
export function useDue() {
  useEffect(() => {
    const refresh = () => void loadDue();
    refresh();
    const timer = setInterval(() => {
      if (day(new Date(), get().timezone) !== get().today && !get().loading) refresh();
    }, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return useReview();
}
function merge(id: string, state: ReviewState) {
  const { baseline } = useWorkspace.getState();
  if (baseline?.id === id && baseline.reviewVersion < state.reviewVersion) {
    const { mastery, reviewVersion, reviewStep, lastReviewAt, nextReviewAt } = state;
    useWorkspace.setState({
      baseline: { ...baseline, mastery, reviewVersion, reviewStep, lastReviewAt, nextReviewAt },
    });
  }
}
export async function updateReview(id: string, input: ReviewInput, complete: boolean) {
  if (get().pendingIds.includes(id)) return;
  const n = session;
  set({ pendingIds: [...get().pendingIds, id] });
  try {
    const state = complete
      ? (await completeReview(id, input).send()).review
      : await setMastery(id, input).send();
    if (session !== n) return;
    merge(id, state);
    await loadDue();
    return state;
  } catch (e) {
    if (session === n && e instanceof ApiError && e.status === 409) {
      await loadDue();
      if (session === n && useWorkspace.getState().activeId === id) {
        const fresh = await getDocument(id);
        if (n === session) merge(id, fresh);
      }
    }
    throw e;
  } finally {
    if (session === n) set({ pendingIds: get().pendingIds.filter((item) => item !== id) });
  }
}
