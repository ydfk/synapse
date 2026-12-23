import { readStream } from "./chat-stream";
import type { Ask } from "./assistant-types";
import { vi } from "vitest";
const ask: Ask = {
  context: { mode: "document" },
  question: "测试",
  turnId: crypto.randomUUID(),
  documentVersion: 1,
};
const frame = (event: string, payload: unknown) =>
  "event: " + event + "\r\ndata: " + JSON.stringify(payload) + "\r\n\r\n";
const prefix =
  frame("meta", {
    turnId: ask.turnId,
    contextMode: "document",
    modelName: "demo",
    documentVersion: 1,
  }) +
  ": ping\n\n" +
  frame("delta", { seq: 1, text: "你好" });
const done = frame("done", {
  turnId: ask.turnId,
  questionId: crypto.randomUUID(),
  answerId: crypto.randomUUID(),
});
function response(text: string) {
  return new Response(
    new ReadableStream({
      start(c) {
        const b = new TextEncoder().encode(text);
        for (let i = 0; i < b.length;) {
          const n = 1 + (i % 7);
          c.enqueue(b.slice(i, i + n));
          i += n;
        }
        c.close();
      },
    }),
    { headers: { "Content-Type": "text/event-stream" } }
  );
}
test("多字节分片与终帧", async () => {
  const emit = vi.fn();
  expect(await readStream(response(prefix + done), ask, emit)).toBe(true);
  expect(emit.mock.calls).toEqual([["你好"]]);
  await expect(
    readStream(
      response(
        prefix +
          frame("error", { status: 502, code: "provider_error", detail: "失败", retryable: true })
      ),
      ask,
      emit
    )
  ).rejects.toThrow("失败");
  await expect(
    readStream(response(prefix + frame("delta", { seq: 3, text: "x" })), ask, emit)
  ).rejects.toThrow();
});
test("缺终帧对账，取消无重发，401清会话", async () => {
  vi.stubEnv("VITE_USE_MOCK", "false");
  vi.resetModules();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(response(prefix))
    .mockResolvedValueOnce(new Response(JSON.stringify({ items: [{ turnId: ask.turnId }] })))
    .mockResolvedValueOnce(new Response('{"detail":"过期"}', { status: 401 }));
  vi.stubGlobal("fetch", fetcher);
  try {
    const { streamChat } = await import("./chat-stream");
    const transport = await import("./transport");
    transport.setAccessToken("test");
    const c = new AbortController();
    await streamChat("a", ask, c.signal, vi.fn());
    expect(fetcher.mock.calls[1][0]).toContain("/chat?");
    c.abort();
    await expect(streamChat("a", ask, c.signal, vi.fn())).rejects.toThrow();
    await expect(streamChat("a", ask, new AbortController().signal, vi.fn())).rejects.toThrow(
      "过期"
    );
    expect(transport.getAccessToken()).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
