import { render, screen, fireEvent } from "@testing-library/react";
import { DocumentCanvas } from "./document-canvas";
import { useWorkspace } from "@/store/workspace-store";
import { useDocumentShortcuts } from "@/hooks/use-document-shortcuts";
function Fixture() {
  useDocumentShortcuts(useWorkspace((s) => s.toggleMode));
  return <DocumentCanvas />;
}
test("切换与实时编辑", () => {
  render(<Fixture />);
  fireEvent.keyDown(window, { ctrlKey: true, key: "e", isComposing: true });
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.keyDown(window, { metaKey: true, key: "e" });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "# 知识库" } });
  expect(screen.getByText("知识库").tagName).toBe("H1");
  fireEvent.keyDown(window, { ctrlKey: true, key: "e" });
  expect(screen.queryByRole("textbox")).toBeNull();
});

test("切换窄屏预览保留编辑节点和光标", () => {
  useWorkspace.setState({ mode: "split", draft: "Vue" });
  render(<DocumentCanvas />);
  const editor = screen.getByRole("textbox") as HTMLTextAreaElement;
  editor.setSelectionRange(1, 1);
  fireEvent.click(screen.getByText("预览"));
  expect(screen.getByText("预览")).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByText("源码"));
  expect(screen.getByRole("textbox")).toBe(editor);
  expect(editor.selectionStart).toBe(1);
});
