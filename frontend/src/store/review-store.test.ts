import { vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDue, loadDue, useReview, updateReview } from "./review-store";
import { useWorkspace } from "./workspace-store";
import type { DocumentDTO } from "@/lib/api/library-types";
const mocks = vi.hoisted(() => ({ due: vi.fn(), complete: vi.fn() }));
vi.mock("@/lib/api/methods/study", () => ({
  listDue: () => ({ send: mocks.due }),
  completeReview: () => ({ send: mocks.complete }),
}));
test("跨日、回退和失败保留", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-12-17T15:59:50Z"));
    const result = {
      items: [{ id: "a" }],
      total: 1,
      page: 1,
      pageSize: 20,
      today: "2026-12-17",
      timezone: "Asia/Shanghai",
    };
    mocks.due.mockResolvedValueOnce({ ...result, items: [] }).mockResolvedValue(result);
    await loadDue(2);
    expect(mocks.due).toHaveBeenCalledTimes(2);
    const hook = renderHook(() => useDue());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(mocks.due).toHaveBeenCalledTimes(4);
    hook.unmount();
    const input = { mastery: "fuzzy" as const, reviewVersion: 1 };
    mocks.complete.mockRejectedValueOnce(Error("断网"));
    await expect(updateReview("a", input, true)).rejects.toThrow();
    expect(useReview.getState().items).toHaveLength(1);
    useWorkspace.setState({
      baseline: { id: "a", reviewVersion: 1 } as DocumentDTO,
      draft: "未存稿",
    });
    mocks.complete.mockResolvedValue({ review: { reviewVersion: 2, mastery: "fuzzy" } });
    await updateReview("a", input, true);
    expect(useWorkspace.getState().draft).toBe("未存稿");
    expect(useWorkspace.getState().baseline?.reviewVersion).toBe(2);
  } finally {
    vi.useRealTimers();
  }
});
