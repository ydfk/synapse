import { create } from "zustand";
import { getDocument } from "@/lib/api/methods/library";
import type { DocumentDTO } from "@/lib/api/library-types";
import { useSession } from "./session-store";
export type StudySelection = {
  documentId: string;
  revision: number;
  start: number;
  end: number;
  text: string;
};
interface Workspace {
  selection: StudySelection | "invalid" | null;
  insertionAnchor: StudySelection | null;
  uploading: boolean;
  drawerTab: "closed" | "highlights" | "chat" | "relations";
  saveState: "clean" | "saving" | "dirty" | "saved" | "error" | "conflict";
  saveError: string;
  epoch: number;
  activeId: string;
  baseline: DocumentDTO | null;
  draft: string;
  mode: "read" | "split";
  error: string;
  edit: (draft: string) => void;
  draftRevision: number;
  toggleMode: () => void;
  open: (id: string) => Promise<void>;
  accept: (doc: DocumentDTO) => void;
}
let sequence = 0;
const initial = {
  selection: null,
  insertionAnchor: null,
  uploading: false,
  drawerTab: "closed" as const,
  saveState: "clean" as const,
  saveError: "",
  epoch: 0,
  draftRevision: 0,
  activeId: "",
  baseline: null,
  draft: "",
  mode: "read" as const,
  error: "",
};
export const useWorkspace = create<Workspace>((set, get) => ({
  ...initial,
  edit(draft) {
    set({
      saveState: get().saveState === "conflict" ? "conflict" : "dirty",
      draft,
      draftRevision: get().draftRevision + 1,
    });
  },
  toggleMode() {
    set({ mode: get().mode === "read" ? "split" : "read" });
  },
  async open(id) {
    const request = ++sequence;
    set({ ...initial, epoch: request, activeId: id });
    try {
      const doc = await getDocument(id).send();
      if (request === sequence) get().accept(doc);
    } catch (e) {
      if (request === sequence) set({ error: e instanceof Error ? e.message : "读取失败" });
    }
  },
  accept(doc) {
    if (doc.id === get().activeId) set({ baseline: doc, draft: doc.content, error: "" });
  },
}));
useSession.subscribe((s, prev) => {
  if (s.profile?.id !== prev.profile?.id) {
    sequence++;
    queueMicrotask(() => {
      if (!useSession.getState().profile) useWorkspace.setState(initial);
    });
  }
});
