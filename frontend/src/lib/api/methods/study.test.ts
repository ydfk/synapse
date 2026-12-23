import { vi } from "vitest";
import { setAccessToken } from "../transport";
test("模拟学习闭环", async () => {
  vi.stubEnv("VITE_USE_MOCK", "true");
  vi.resetModules();
  try {
    setAccessToken("test");
    const a = await import("./study"),
      l = await import("./library");
    const d = await l.createDocument({
      title: "Vue",
      folderId: null,
      parentId: null,
      content: "",
      tagNames: [],
    });
    expect((await a.listDue()).total).toBe(1);
    await a.setMastery(d.id, { mastery: "fuzzy", reviewVersion: 1 });
    const input = { mastery: "mastered" as const, reviewVersion: 2 };
    expect((await a.completeReview(d.id, input)).log.intervalDays).toBe(1);
    await expect(a.completeReview(d.id, input).send()).rejects.toMatchObject({ status: 409 });
    expect((await a.listDue()).total).toBe(0);
    expect((await a.listReviews(d.id)).total).toBe(1);
  } finally {
    vi.unstubAllEnvs();
  }
});
