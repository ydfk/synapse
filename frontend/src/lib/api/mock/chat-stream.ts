import { settings, turns } from "./assistant";
import { documents } from "./library";
import type { Ask, Message } from "../assistant-types";
import { getAccessToken } from "../transport";
export async function mockChat(
  id: string,
  ask: Ask,
  signal: AbortSignal,
  emit: (text: string) => void
) {
  signal.throwIfAborted();
  if (
    !getAccessToken() ||
    !settings.hasApiKey ||
    documents.get(id)?.version !== ask.documentVersion
  )
    throw new Error("请登录并检查模型设置及版本");
  const history = turns.get(id) ?? [];
  if (history.some((t) => t.turnId === ask.turnId)) throw new Error("对话已存在");
  const message = (role: Message["role"], content: string): Message => ({
    id: crypto.randomUUID(),
    documentId: id,
    turnId: ask.turnId,
    role,
    content,
    contextMode: ask.context.mode,
    documentVersion: ask.documentVersion,
    modelName: settings.modelName,
    createdAt: new Date().toISOString(),
  });
  const question = message("user", ask.question);
  let answer = "";
  for (const text of ["先理解概念，", "再通过例子验证。"]) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", stop);
        resolve();
      }, 120);
      function stop() {
        clearTimeout(timer);
        reject(signal.reason);
      }
      signal.addEventListener("abort", stop, { once: true });
    });
    signal.throwIfAborted();
    emit(text);
    answer += text;
  }
  signal.throwIfAborted();
  turns.set(id, [
    { turnId: ask.turnId, question, answer: message("assistant", answer) },
    ...history,
  ]);
}
