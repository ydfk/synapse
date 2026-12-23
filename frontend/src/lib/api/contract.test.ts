import { vi } from "vitest";
import * as library from "./methods/library";
import * as ai from "./methods/assistant";
import * as study from "./methods/study";
import { readImage, uploadImage } from "./methods/media";
import { streamChat } from "./chat-stream";
import { setAccessToken } from "./transport";
import { beforeEach, describe, expect, test } from "vitest";

import { clearAccessToken, getAccessToken } from ".";
import { getHealth, getProfile, login, register } from "./methods/user";

describe("shared API contract", () => {
  beforeEach(() => {
    clearAccessToken();
  });

  test("uses the same health shape as both real backends", async () => {
    await expect(getHealth().send()).resolves.toEqual({
      status: "ok",
      service: "mock-backend",
      version: "1.0.0",
    });
  });

  test("registers, stores the login token, and loads a profile", async () => {
    const user = await register({ username: "alice", password: "pass123" }).send();
    expect(user.username).toBe("alice");

    await login({ username: "alice", password: "pass123" }).send();
    expect(getAccessToken()).toBe("mock-jwt-token");

    await expect(getProfile().send()).resolves.toMatchObject({ username: "admin" });
  });
});
test("拒绝没有注册的模拟请求", async () => {
  const { alovaInstance } = await import(".");
  await expect(alovaInstance.Get("/unknown").send()).rejects.toThrow();
});

test("普通接口路径与方法与后端一致", () => {
  const user = { username: "test", password: "test" },
    id = "doc",
    folder = { name: "A", parentId: null, position: 0 },
    doc = { title: "a", tagNames: [], content: "", folderId: null },
    review = { mastery: "fuzzy" as const, reviewVersion: 1 };
  const requests = [
    getHealth(),
    register(user),
    login(user),
    getProfile(),
    library.getTree(),
    library.createFolder(folder),
    library.replaceFolder(id, { ...folder, version: 1 }),
    library.deleteFolder(id, 1),
    library.listTags(),
    library.listDocuments(),
    library.createDocument({ ...doc, parentId: null }),
    library.getDocument(id),
    library.replaceDocument(id, { ...doc, version: 1 }),
    library.deleteDocument(id, 1),
    library.getRelations(id),
    ai.getAISettings(),
    ai.saveAISettings({ baseUrl: "", keyAction: "keep", modelName: "m", version: 1 }),
    ai.listTurns(id),
    ai.distill(id, 1, "turn"),
    ai.recommend(id, 1),
    ai.generateDraft(id, 1, "test"),
    study.listDue(),
    study.setMastery(id, review),
    study.completeReview(id, review),
    study.listReviews(id),
  ];
  expect(requests.map((r) => r.type + " " + r.url)).toEqual([
    "GET /health",
    "POST /auth/register",
    "POST /auth/login",
    "GET /auth/profile",
    "GET /tree",
    "POST /folders",
    "PUT /folders/doc",
    "DELETE /folders/doc",
    "GET /tags",
    "GET /documents",
    "POST /documents",
    "GET /documents/doc",
    "PUT /documents/doc",
    "DELETE /documents/doc",
    "GET /documents/doc/relations",
    "GET /settings/ai",
    "PUT /settings/ai",
    "GET /documents/doc/chat",
    "POST /documents/doc/ai/distill",
    "POST /documents/doc/ai/recommendations",
    "POST /documents/doc/ai/draft",
    "GET /reviews/due",
    "PUT /documents/doc/mastery",
    "POST /documents/doc/reviews",
    "GET /documents/doc/reviews",
  ]);
});
test("特殊传输全部使用离线夹具", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  try {
    setAccessToken("test");
    const d = await library.createDocument({
      title: "A",
      content: "复习",
      tagNames: [],
      folderId: null,
      parentId: null,
    });
    const file = new File(["fixture"], "a.png", { type: "image/png" });
    const asset = await uploadImage(d.id, file);
    expect(await readImage(asset.url)).toBe(file);
    expect((await library.exportDocument(d.id, "zip")).type).toBe("application/zip");
    const config = await ai.getAISettings();
    await ai.saveAISettings({
      version: config.version,
      baseUrl: config.allowedBaseUrls[0],
      modelName: "demo",
      apiKey: "sentinel",
      keyAction: "replace",
    });
    const turnId = crypto.randomUUID();
    await streamChat(
      d.id,
      { turnId, question: "q", context: { mode: "document" }, documentVersion: 1 },
      new AbortController().signal,
      vi.fn()
    );
    expect((await ai.listTurns(d.id)).items[0].turnId).toBe(turnId);
    expect(fetcher).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
