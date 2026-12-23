import { vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { MasteryControl } from "./mastery-control";
import { updateReview } from "@/store/review-store";
import type { Summary } from "@/lib/api/study-types";
vi.mock("@/store/review-store", () => ({
  useDue: () => ({ pendingIds: [], today: "2026-12-17", timezone: "Asia/Shanghai" }),
  updateReview: vi.fn(),
}));
test("未来日期不能完成，单独变更自评", () => {
  render(
    <MasteryControl
      doc={
        {
          id: "a",
          mastery: "fuzzy",
          reviewVersion: 2,
          nextReviewAt: "2026-12-17T16:00:00Z",
        } as Summary
      }
    />
  );
  expect(screen.getByText("完成复习")).toBeDisabled();
  expect(screen.getAllByRole("option")).toHaveLength(3);
  fireEvent.change(screen.getByLabelText("掌握度"), { target: { value: "mastered" } });
  expect(updateReview).toHaveBeenCalledWith("a", { mastery: "mastered", reviewVersion: 2 }, false);
});
