import { locate, studyContext } from "./use-study-selection";
import { useWorkspace } from "@/store/workspace-store";
test("仅选区且不回退", () => {
  expect(locate("aaa", "aa")).toBe(-1);
  expect(locate("🚀概念", "概念")).toBe(2);
  useWorkspace.setState({
    draft: "🚀概念",
    activeId: "a",
    draftRevision: 1,
    selection: { documentId: "a", revision: 1, start: 2, end: 4, text: "概念" },
  });
  expect(studyContext()).toEqual({ mode: "selection", text: "概念" });
  useWorkspace.setState({ draftRevision: 2 });
  expect(studyContext).toThrow();
  useWorkspace.setState({ selection: "invalid" });
  expect(studyContext).toThrow();
});
