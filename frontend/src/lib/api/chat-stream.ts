import { createParser } from "eventsource-parser";
import { authorizedFetch, useMock, ApiError } from "./transport";
import { listTurns } from "./methods/assistant";
import type { Ask } from "./assistant-types";
export class StreamError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean
  ) {
    super(message);
  }
}
const invalid = () => new StreamError("对话流格式错误", true);
export async function readStream(response: Response, ask: Ask, emit: (text: string) => void) {
  if (response.headers.get("Content-Type")?.split(";")[0] !== "text/event-stream" || !response.body)
    throw invalid();
  const reader = response.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let meta = false,
    seq = 0,
    done = false;
  const parser = createParser({
    maxBufferSize: 1024 * 1024,
    onError() {
      throw invalid();
    },
    onEvent({ event, data }) {
      const v = JSON.parse(data);
      if (done || !v) throw invalid();
      if (
        event === "error" &&
        Number.isInteger(v.status) &&
        v.status >= 400 &&
        typeof v.code === "string" &&
        typeof v.detail === "string" &&
        typeof v.retryable === "boolean"
      )
        throw new StreamError(v.detail, v.retryable);
      if (!meta) {
        if (
          event !== "meta" ||
          v.turnId !== ask.turnId ||
          v.contextMode !== ask.context.mode ||
          v.documentVersion !== ask.documentVersion ||
          typeof v.modelName !== "string" ||
          !v.modelName
        )
          throw invalid();
        meta = true;
        return;
      }
      if (event === "delta" && v.seq === seq + 1 && typeof v.text === "string" && v.text) {
        seq++;
        emit(v.text);
        return;
      }
      const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
      if (
        event === "done" &&
        seq > 0 &&
        v.turnId === ask.turnId &&
        uuid.test(v.questionId) &&
        uuid.test(v.answerId) &&
        v.questionId !== v.answerId
      ) {
        done = true;
        return;
      }
      throw invalid();
    },
  });
  try {
    while (!done) {
      const chunk = await reader.read();
      if (chunk.done) {
        parser.feed(decoder.decode());
        break;
      }
      parser.feed(decoder.decode(chunk.value, { stream: true }));
    }
    return done;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
export async function streamChat(
  id: string,
  ask: Ask,
  signal: AbortSignal,
  emit: (text: string) => void
) {
  signal.throwIfAborted();
  if (useMock) return (await import("./mock/chat-stream")).mockChat(id, ask, signal, emit);
  try {
    const response = await authorizedFetch("/documents/" + id + "/chat/stream", {
      method: "POST",
      signal,
      headers: {
        Accept: "text/event-stream, application/problem+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(ask),
    });
    if (await readStream(response, ask, emit)) return;
  } catch (e) {
    signal.throwIfAborted();
    if (e instanceof StreamError || (e instanceof ApiError && e.problem.code !== "turn_exists"))
      throw e;
  }
  signal.throwIfAborted();
  const history = await listTurns(id);
  signal.throwIfAborted();
  if (!history.items.some((t) => t.turnId === ask.turnId))
    throw new StreamError("回答中断，未找到完整记录", true);
}
