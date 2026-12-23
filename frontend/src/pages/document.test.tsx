import { render, screen } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { createDocument } from "@/lib/api/methods/library";
import { setAccessToken } from "@/lib/api/transport";
import { useWorkspace } from "@/store/workspace-store";
import DocumentPage from "./document";
test("打开与切换默认阅读", async () => {
  setAccessToken("mock");
  const create = (title: string) =>
    createDocument({
      title,
      folderId: null,
      parentId: null,
      content: "**正文**",
      tagNames: [],
    }).send();
  const a = await create("A"),
    b = await create("B");
  const open = useWorkspace.getState().open;
  await Promise.all([open(a.id), open(b.id)]);
  expect(useWorkspace.getState().baseline?.id).toBe(b.id);
  render(
    <RouterProvider
      router={createMemoryRouter([{ path: "/documents/:documentId", element: <DocumentPage /> }], {
        initialEntries: ["/documents/" + a.id],
      })}
    />
  );
  expect(await screen.findByText("正文")).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(document.querySelector('[data-glass="toolbar"]')).toBeInTheDocument();
  const canvas = screen.getByText("正文").closest("[data-study-canvas]");
  expect(canvas).toBeInTheDocument();
  expect(canvas?.querySelector("[data-glass]")).toBeNull();
});

test("下载离线包使用最新草稿", async () => {
  const { flush } = await import("@/hooks/use-autosave");
  const { exportDocument } = await import("@/lib/api/methods/library");
  const { unzipSync, strFromU8 } = await import("fflate");
  setAccessToken("mock");
  const d = await createDocument({
    title: "记录",
    content: "旧",
    folderId: null,
    parentId: null,
    tagNames: [],
  }).send();
  await useWorkspace.getState().open(d.id);
  useWorkspace.getState().edit("新稿");
  expect(await flush()).toBe(true);
  const blob = await exportDocument(d.id, "zip");
  const raw = await new Promise<ArrayBuffer>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.readAsArrayBuffer(blob);
  });
  expect(strFromU8(unzipSync(new Uint8Array(raw))["document.md"])).toBe("新稿");
});
