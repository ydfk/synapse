import { vi } from "vitest";
import { useWorkspace } from "./workspace-store";
import { useAssistant } from "./assistant-store";
import { askQuestion } from "@/hooks/use-chat-stream";
import { streamChat } from "@/lib/api/chat-stream";
vi.mock("@/lib/api/chat-stream", () => ({
  streamChat: vi.fn(),
  StreamError: class extends Error {},
}));
test("保存失败不发请求，切页后忽略旧流", async () => {
  useWorkspace.setState({ activeId: "a", uploading: true });
  expect(await askQuestion("q")).toBe(false);
  expect(streamChat).not.toHaveBeenCalled();
  useWorkspace.setState({
    uploading: false,
    baseline: { version: 1, content: "" } as NonNullable<
      ReturnType<typeof useWorkspace.getState>["baseline"]
    >,
  });
  vi.mocked(streamChat).mockImplementation(async (_, __, signal, emit) => {
    useWorkspace.setState({ epoch: 5, activeId: "b" });
    expect(signal.aborted).toBe(true);
    emit("旧文");
  });
  await askQuestion("q");
  expect(streamChat).toHaveBeenCalledOnce();
  expect(useAssistant.getState().answer).toBe("");
});
