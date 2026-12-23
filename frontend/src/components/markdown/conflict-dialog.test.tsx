import { render, screen } from "@testing-library/react";
import { setAccessToken } from "@/lib/api/transport";
import { createDocument, getDocument, replaceDocument } from "@/lib/api/methods/library";
import { useWorkspace } from "@/store/workspace-store";
import { flush } from "@/hooks/use-autosave";
import { ConflictDialog } from "./conflict-dialog";
test("旧稿不会覆盖其他标签页", async () => {
  setAccessToken("mock");
  const input = { title: "测试", content: "初始", tagNames: [], folderId: null };
  const d = await createDocument({ ...input, parentId: null }).send();
  await useWorkspace.getState().open(d.id);
  await replaceDocument(d.id, { ...input, version: 1, content: "其他标签页" }).send();
  useWorkspace.getState().edit("本地");
  expect(await flush()).toBe(false);
  render(<ConflictDialog />);
  expect(await screen.findByDisplayValue("其他标签页")).toBeInTheDocument();
  expect((await getDocument(d.id).send()).content).toBe("其他标签页");
  expect(useWorkspace.getState().draft).toBe("本地");
});
