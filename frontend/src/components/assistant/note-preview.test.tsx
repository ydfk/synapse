import { vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NotePreview } from "./note-preview";
import { useWorkspace } from "@/store/workspace-store";
import type { DocumentDTO } from "@/lib/api/library-types";
import { replaceDocument } from "@/lib/api/methods/library";
vi.mock("@/lib/api/methods/assistant", () => ({
  distill: () => ({ send: async () => ({ markdown: "笔记", documentVersion: 1 }) }),
}));
vi.mock("@/lib/api/methods/library", () => ({
  replaceDocument: vi.fn(() => ({
    send: async () => {
      throw Error("断网");
    },
  })),
}));
test("取消、版本失效和单次插入", async () => {
  useWorkspace.setState({
    baseline: { version: 1, content: "a", tags: [] } as unknown as DocumentDTO,
    activeId: "a",
    draft: "a",
  });
  render(<NotePreview turnId="x" disabled={false} />);
  async function open() {
    fireEvent.click(screen.getByText("整理并插入文档"));
    return screen.findByText("确认插入");
  }
  await open();
  fireEvent.click(screen.getByText("取消"));
  const stale = await open();
  useWorkspace.setState({ draftRevision: 3 });
  fireEvent.click(stale);
  expect(replaceDocument).not.toHaveBeenCalled();
  const btn = await open();
  fireEvent.click(btn);
  fireEvent.click(btn);
  expect(useWorkspace.getState().draft).toBe("a\n\n笔记");
  expect(replaceDocument).toHaveBeenCalledOnce();
});
