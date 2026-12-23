import { vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useLibrary } from "@/store/library-store";
import { FolderTree } from "./folder-tree";
test("展开当前路径", () => {
  const f = { position: 0, version: 1, createdAt: "", updatedAt: "" };
  useLibrary.setState({
    reloadTree: vi.fn(),
    reloadTags: vi.fn(),
    folders: [
      { ...f, id: "a", name: "前端", parentId: null },
      { ...f, id: "b", name: "Vue", parentId: "a" },
    ],
    documents: [{ id: "c", title: "响应式", folderId: "b" }],
  });
  render(
    <MemoryRouter initialEntries={["/documents/c"]}>
      <FolderTree />
    </MemoryRouter>
  );
  expect(screen.getByText("响应式").closest("a")).toHaveAttribute("aria-current", "page");
});
