import { vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useWorkspace } from "@/store/workspace-store";
import type { DocumentDTO } from "@/lib/api/library-types";
import { flush, useAutosave } from "./use-autosave";
const replace = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/methods/library", () => ({ replaceDocument: replace }));
test("防抖并合并保存期间的修改", async () => {
  vi.useFakeTimers();
  const doc = { id: "a", version: 1, content: "", tags: [] } as unknown as DocumentDTO;
  useWorkspace.setState({ baseline: doc, epoch: 2 });
  let resolve!: (d: DocumentDTO) => void;
  replace
    .mockReturnValueOnce({ send: () => new Promise<DocumentDTO>((r) => (resolve = r)) })
    .mockReturnValueOnce({ send: async () => ({ ...doc, content: "abc", version: 3 }) });
  const { unmount } = renderHook(useAutosave);
  const edit = useWorkspace.getState().edit;
  act(() => edit("a"));
  act(() => vi.advanceTimersByTime(799));
  expect(replace).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  expect(replace).toHaveBeenCalledTimes(1);
  act(() => {
    edit("ab");
    edit("abc");
  });
  resolve({ ...doc, content: "a", version: 2 });
  expect(await flush()).toBe(true);
  expect(replace).toHaveBeenCalledTimes(2);
  expect(replace.mock.calls[1][1]).toMatchObject({ content: "abc", version: 2 });
  act(() => edit("断网"));
  replace.mockReturnValueOnce({
    send: async () => {
      throw Error();
    },
  });
  expect(await flush()).toBe(false);
  expect(useWorkspace.getState().draft).toBe("断网");
  unmount();
  vi.useRealTimers();
});
