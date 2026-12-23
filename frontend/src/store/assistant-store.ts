import { create } from "zustand";
import type { Turn, Note, Topics } from "@/lib/api/assistant-types";
import { useWorkspace } from "./workspace-store";
import { useSession } from "./session-store";
type Assistant = {
  documentId: string;
  turnId: string;
  answer: string;
  question: string;
  error: string;
  busy: boolean;
  retryable: boolean;
  turns: Turn[];
  note?: Note;
  topics?: Topics;
};
const initial: Assistant = {
  documentId: "",
  turnId: "",
  answer: "",
  question: "",
  error: "",
  busy: false,
  retryable: false,
  turns: [],
  note: undefined,
  topics: undefined,
};
export const useAssistant = create<Assistant>(() => initial);
let controller: AbortController | undefined;
export function stopChat(reset = false) {
  controller?.abort();
  controller = undefined;
  useAssistant.setState(
    reset ? initial : { busy: false, error: "回答已停止，未完成内容仅在此显示", retryable: true }
  );
}
export function startChat(documentId: string, question: string) {
  controller?.abort();
  controller = new AbortController();
  useAssistant.setState({
    documentId,
    question,
    turnId: crypto.randomUUID(),
    answer: "",
    busy: true,
    error: "",
    retryable: false,
  });
  return controller.signal;
}
useWorkspace.subscribe((s, p) => {
  if (s.epoch !== p.epoch || (s.drawerTab !== "chat" && p.drawerTab === "chat")) stopChat(true);
});
useSession.subscribe((s, p) => {
  if (s.profile?.id !== p.profile?.id) stopChat(true);
});
