import * as api from "../methods/library";
import { clearAccessToken, setAccessToken } from "../transport";
test("内存知识库联动", async () => {
  clearAccessToken();
  await expect(api.getTree().send()).rejects.toMatchObject({ status: 401 });
  setAccessToken("mock");
  const f = await api.createFolder({ name: "前端", parentId: null, position: 0 }).send();
  const input = { title: "Vue", content: "响应式", tagNames: ["vue"], folderId: f.id };
  const d = await api.createDocument({ ...input, parentId: null }).send();
  await expect(api.deleteFolder(f.id, 1).send()).rejects.toMatchObject({ status: 409 });
  expect((await api.listDocuments({ q: "响应式" }).send()).total).toBe(1);
  expect((await api.exportDocument(d.id)).size).toBe(9);
  await api.replaceDocument(d.id, { ...input, version: 1 }).send();
  await expect(api.replaceDocument(d.id, { ...input, version: 1 }).send()).rejects.toMatchObject({
    status: 409,
  });
  await api.deleteDocument(d.id, 2).send();
  await api.deleteFolder(f.id, 1).send();
}, 10000);
