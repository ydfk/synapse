import { vi } from "vitest";
import { setAccessToken } from "../transport";
test("模拟设置、历史和发散全程离线", async () => {
  vi.stubEnv("VITE_USE_MOCK", "true");
  vi.resetModules();
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  try {
    setAccessToken("test");
    const a = await import("./assistant"),
      l = await import("./library");
    const d = await l.createDocument({
      folderId: null,
      parentId: null,
      title: "Vue",
      content: "",
      tagNames: [],
    });
    await expect(a.recommend(d.id, 1).send()).rejects.toMatchObject({ status: 409 });
    const s = await a.getAISettings();
    const saved = await a.saveAISettings({
      version: 0,
      baseUrl: s.allowedBaseUrls[0],
      modelName: "demo",
      keyAction: "replace",
      apiKey: "sentinel",
    });
    expect(saved.hasApiKey).toBe(true);
    expect(JSON.stringify([saved, await a.getAISettings()])).not.toContain("sentinel");
    expect((await a.listTurns(d.id)).total).toBe(0);
    expect((await a.recommend(d.id, 1)).items).toHaveLength(3);
    expect(await a.generateDraft(d.id, 1, "A")).toMatchObject({ title: "A", documentVersion: 1 });
    await expect(a.distill(d.id, 1, "x").send()).rejects.toMatchObject({ status: 404 });
    expect(fetcher).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
