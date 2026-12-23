import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { DueList } from "./due-list";
const mocks = vi.hoisted(() => ({ due: vi.fn(), complete: vi.fn() }));
vi.mock("@/lib/api/methods/study", () => ({
  listDue: () => ({ send: mocks.due }),
  completeReview: () => ({ send: mocks.complete }),
}));
test("防止双击，完成后刷新", async () => {
  mocks.due
    .mockResolvedValueOnce({
      items: [{ id: "a", mastery: "fuzzy", title: "Vue", overdue: true, reviewVersion: 1 }],
      total: 21,
    })
    .mockResolvedValue({ items: [], total: 0 });
  mocks.complete.mockResolvedValue({ review: { nextReviewAt: new Date().toISOString() } });
  render(
    <MemoryRouter>
      <DueList />
    </MemoryRouter>
  );
  expect(await screen.findByText("Vue")).toHaveAttribute("href", "/documents/a");
  expect(screen.getByText("下一页")).toBeEnabled();
  const btn = screen.getByText("完成复习");
  fireEvent.click(btn);
  fireEvent.click(btn);
  await waitFor(() => expect(screen.getByText(/今天没有/)).toBeVisible());
  expect(mocks.complete).toHaveBeenCalledOnce();
});
