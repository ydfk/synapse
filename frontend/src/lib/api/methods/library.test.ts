import * as api from "./library";
import { vi } from "vitest";
import { setAccessToken } from "../transport";
test("目录与文档路径", () => {
  const write = { title: "x", content: "", tagNames: [], folderId: null };
  const folder = { name: "x", parentId: null, position: 0 };
  const requests = [
    api.getTree(),
    api.listTags(),
    api.createFolder(folder),
    api.replaceFolder("a", { ...folder, version: 1 }),
    api.deleteFolder("a", 1),
    api.listDocuments({ q: "C#" }),
    api.getDocument("a"),
    api.createDocument({ ...write, parentId: null }),
    api.replaceDocument("a", { ...write, version: 2 }),
    api.deleteDocument("a", 2),
  ];
  expect(requests.map((m) => m.type + " " + m.url)).toEqual([
    "GET /tree",
    "GET /tags",
    "POST /folders",
    "PUT /folders/a",
    "DELETE /folders/a",
    "GET /documents",
    "GET /documents/a",
    "POST /documents",
    "PUT /documents/a",
    "DELETE /documents/a",
  ]);
  expect(requests[9].data).toBeUndefined();
  expect(requests[9].config.params).toEqual({ version: 2 });
});
test("真实适配器传递令牌、编码、处理冲突", async () => {
  vi.stubEnv("VITE_USE_MOCK", "false");
  vi.resetModules();
  const real = await import("./library");
  setAccessToken("test");
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response("{}"))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response('{"detail":"版本变化"}', { status: 409 }))
    .mockResolvedValueOnce(new Response("abc"));
  vi.stubGlobal("fetch", fetcher);
  try {
    await real.listDocuments({ q: "C#" }).send();
    expect(fetcher.mock.calls[0][0]).toContain("C%23");
    await real.deleteFolder("a", 1).send();
    await expect(real.deleteDocument("a", 2).send()).rejects.toThrow("版本变化");
    expect(await (await real.exportDocument("a")).text()).toBe("abc");
    expect(fetcher.mock.calls[3][1].headers.get("Authorization")).toBe("Bearer test");
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

test("关联候选和空值", async () => {
  vi.stubEnv("VITE_USE_MOCK", "true");
  vi.resetModules();
  try {
    setAccessToken("test");
    const l = await import("./library");
    const create = (title: string, content = "") =>
      l.createDocument({ title, content, tagNames: [], parentId: null, folderId: null });
    const doc = await create("文档", "[[vue]]");
    await create("Vue");
    await create("Vue");
    expect(await l.getRelations(doc.id)).toMatchObject({
      parent: null,
      children: [],
      outgoing: [{ status: "ambiguous" }],
      backlinks: [],
    });
    await expect(l.getRelations("none").send()).rejects.toMatchObject({ status: 404 });
  } finally {
    vi.unstubAllEnvs();
  }
});
