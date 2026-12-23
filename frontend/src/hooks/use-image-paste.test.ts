import { renderHook, act, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { useImagePaste } from "./use-image-paste";
import { useWorkspace } from "@/store/workspace-store";
vi.mock("@/lib/api/methods/media", () => ({
  uploadImage: async (_: string, f: File) => ({ url: f.name }),
}));
test("图片按顺序插入，普通粘贴放行", async () => {
  useWorkspace.setState({ activeId: "id", draft: "前后" });
  const el = document.createElement("textarea");
  document.body.append(el);
  el.value = "前后";
  el.selectionStart = 1;
  const preventDefault = vi.fn();
  const { result } = renderHook(useImagePaste);
  function paste(files: File[]) {
    act(() =>
      result.current({
        currentTarget: el,
        preventDefault,
        clipboardData: { files },
      } as unknown as React.ClipboardEvent<HTMLTextAreaElement>)
    );
  }
  paste([]);
  expect(preventDefault).not.toHaveBeenCalled();
  paste(["a", "b"].map((name) => new File(["x"], name, { type: "image/png" })));
  await waitFor(() => expect(useWorkspace.getState().draft).toBe("前![图片](a)\n![图片](b)后"));
  el.remove();
});
