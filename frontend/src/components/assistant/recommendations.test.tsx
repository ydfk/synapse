import { vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Recommendations } from "./recommendations";
import { useWorkspace } from "@/store/workspace-store";
import type { DocumentDTO } from "@/lib/api/library-types";
import { createDocument } from "@/lib/api/methods/library";
vi.mock("@/lib/api/methods/assistant", () => ({
  recommend: () => ({
    send: async () => ({
      items: ["A", "B", "C"].map((title) => ({ title, reason: "推荐理由" })),
      documentVersion: 1,
    }),
  }),
  generateDraft: () => ({
    send: async () => ({ title: "A", content: "笔记", documentVersion: 1 }),
  }),
}));
vi.mock("@/lib/api/methods/library", () => ({
  createDocument: vi.fn(() => ({ send: async () => ({ id: "child" }) })),
}));
vi.mock("@/store/library-store", () => ({ useLibrary: () => [], refreshCatalog: async () => {} }));
test("取消无记录，确认只创建一篇", async () => {
  useWorkspace.setState({
    baseline: { id: "a", folderId: null, version: 1, content: "原文" } as DocumentDTO,
    activeId: "a",
    draft: "原文",
  });
  render(
    <MemoryRouter>
      <Recommendations disabled={false} />
    </MemoryRouter>
  );
  fireEvent.click(screen.getByText("AI 发散推荐"));
  expect(await screen.findAllByText("推荐理由")).toHaveLength(3);
  fireEvent.click(screen.getByText("A"));
  fireEvent.click(await screen.findByText("Close"));
  expect(createDocument).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("A"));
  const btn = await screen.findByText("保存");
  fireEvent.click(btn);
  fireEvent.click(btn);
  await waitFor(() => expect(createDocument).toHaveBeenCalledOnce());
  expect(createDocument).toHaveBeenCalledWith({
    title: "A",
    content: "笔记",
    parentId: "a",
    folderId: null,
    tagNames: [],
  });
  expect(useWorkspace.getState().draft).toBe("原文");
});
