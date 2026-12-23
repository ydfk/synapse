import { vi } from "vitest";
import { uploadImage, readImage } from "./media";
import { createDocument } from "./library";
import { setAccessToken } from "../transport";
test("仅请求授权图片", async () => {
  setAccessToken("mock");
  const doc = await createDocument({
    title: "图片",
    content: "",
    tagNames: [],
    parentId: null,
    folderId: null,
  }).send();
  const file = new File(["abc"], "a.png", { type: "image/png" });
  const asset = await uploadImage(doc.id, file);
  expect(await readImage(asset.url)).toBe(file);
  await expect(
    uploadImage(doc.id, new File(["x"], "x.svg", { type: "image/svg+xml" }))
  ).rejects.toMatchObject({ status: 415 });
  vi.stubEnv("VITE_USE_MOCK", "false");
  vi.resetModules();
  const real = await import("./media");
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(asset), { status: 201 }));
  vi.stubGlobal("fetch", fetcher);
  try {
    await expect(real.readImage("https://example.org" + asset.url)).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
    expect(await real.uploadImage(doc.id, file)).toEqual(asset);
    const opts = fetcher.mock.calls[0][1];
    expect(opts.body.get("file").size).toBe(3);
    expect(opts.headers.has("Content-Type")).toBe(false);
    expect(opts.headers.get("Authorization")).toBe("Bearer mock");
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});
