import { useEffect } from "react";
import { flush } from "./use-autosave";
import { studyContext } from "./use-study-selection";
import { useWorkspace } from "@/store/workspace-store";
import { startChat, stopChat, useAssistant } from "@/store/assistant-store";
import { streamChat, StreamError } from "@/lib/api/chat-stream";
import { ApiError } from "@/lib/api/transport";
export async function askQuestion(question: string) {
  const { activeId, epoch } = useWorkspace.getState();
  if (!question.trim() || useAssistant.getState().busy) return false;
  const signal = startChat(activeId, question.trim());
  const { turnId } = useAssistant.getState();
  try {
    const context = studyContext();
    if (!(await flush())) throw new Error("请先保存当前文档");
    signal.throwIfAborted();
    const s = useWorkspace.getState();
    if (
      s.epoch !== epoch ||
      !s.baseline ||
      JSON.stringify(context) !== JSON.stringify(studyContext())
    )
      throw new Error("上下文已变化");
    await streamChat(
      activeId,
      { question: question.trim(), documentVersion: s.baseline.version, turnId, context },
      signal,
      (text) => {
        if (!signal.aborted) useAssistant.setState((p) => ({ answer: p.answer + text }));
      }
    );
    return !signal.aborted;
  } catch (e) {
    if (!signal.aborted)
      useAssistant.setState({
        error: e instanceof Error ? e.message : "回答中断",
        retryable:
          e instanceof StreamError ? e.retryable : !(e instanceof ApiError) || e.status >= 429,
      });
    return false;
  } finally {
    if (!signal.aborted) useAssistant.setState({ busy: false });
  }
}
export function useChatStream() {
  useEffect(() => () => stopChat(true), []);
  return useAssistant();
}
