import { MemoryRouter, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Preview } from "./preview";
import { useLibrary } from "@/store/library-store";
import { useWorkspace } from "@/store/workspace-store";
import type { DocumentDTO } from "@/lib/api/library-types";
import { flush } from "@/hooks/use-autosave";
vi.mock("@/hooks/use-autosave", () => ({ flush: vi.fn(async () => true) }));
function Path() {
  return <p>{useLocation().pathname}</p>;
}
test("先保存，同名取消不修改，唯一跳转", async () => {
  const draft = "==重点== [[Vue]] 和 [[Go]] ==尾注==";
  useWorkspace.setState({
    activeId: "a",
    baseline: { id: "a", content: draft } as DocumentDTO,
    draft,
  });
  useLibrary.setState({
    documents: ["Vue", "Vue", "Go"].map((title, i) => ({ title, id: String(i), folderId: null })),
  });
  render(
    <MemoryRouter>
      <Preview source={draft} wiki />
      <Path />
    </MemoryRouter>
  );
  expect(screen.getByText("重点").tagName).toBe("MARK");
  expect(screen.getByText("尾注").tagName).toBe("MARK");
  fireEvent.click(screen.getByText("Vue"));
  fireEvent.click(await screen.findByText("Close"));
  expect(useWorkspace.getState().draft).toBe(draft);
  fireEvent.click(screen.getByText("Go"));
  await screen.findByText("/documents/2");
  expect(flush).toHaveBeenCalledTimes(2);
});
