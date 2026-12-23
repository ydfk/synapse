import { useEffect } from "react";
import { useWorkspace, type StudySelection } from "@/store/workspace-store";
export function locate(source: string, text: string) {
  const start = source.indexOf(text);
  return text.trim() && start >= 0 && source.indexOf(text, start + 1) < 0 ? start : -1;
}
export function studyContext() {
  const { selection: s, draft, draftRevision, activeId } = useWorkspace.getState();
  if (!s) return { mode: "document" as const };
  if (
    s === "invalid" ||
    s.documentId !== activeId ||
    s.revision !== draftRevision ||
    draft.slice(s.start, s.end) !== s.text
  )
    throw new Error("选区无效，请在源码中重新选择");
  return { mode: "selection" as const, text: s.text };
}
export function useStudySelection() {
  useEffect(() => {
    function capture(event: Event) {
      const { activeId, draftRevision, draft } = useWorkspace.getState();
      const el = event.target;
      if (!(el instanceof Element) || !el.closest("[data-study-canvas]")) return;
      function snapshot(start: number, end: number): StudySelection {
        return {
          documentId: activeId,
          revision: draftRevision,
          start,
          end,
          text: draft.slice(start, end),
        };
      }
      if (el instanceof HTMLTextAreaElement) {
        const s = snapshot(el.selectionStart, el.selectionEnd);
        useWorkspace.setState({ selection: s.text ? s : null, insertionAnchor: s });
        return;
      }
      const range = window.getSelection();
      const article = el.closest("article");
      if (!article || !range || range.isCollapsed) {
        useWorkspace.setState({ selection: null });
        return;
      }
      const text = range.toString();
      const start =
        article.contains(range.anchorNode) &&
        article.contains(range.focusNode) &&
        range.anchorNode === range.focusNode
          ? locate(draft, text)
          : -1;
      useWorkspace.setState({
        selection: start < 0 ? "invalid" : snapshot(start, start + text.length),
      });
    }
    for (const type of ["select", "mouseup", "keyup", "touchend"])
      document.addEventListener(type, capture, true);
    return () => {
      for (const type of ["select", "mouseup", "keyup", "touchend"])
        document.removeEventListener(type, capture, true);
    };
  }, []);
}
