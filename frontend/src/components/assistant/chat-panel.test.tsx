import { vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ChatPanel } from "./chat-panel";
import { useWorkspace } from "@/store/workspace-store";
import type { DocumentDTO } from "@/lib/api/library-types";
import { streamChat } from "@/lib/api/chat-stream";
vi.mock("@/lib/api/methods/assistant", () => ({
  getAISettings: () => ({
    send: async () => ({
      hasApiKey: true,
      encryptionReady: true,
      baseUrl: "https://example.org",
      modelName: "m",
    }),
  }),
  listTurns: () => ({ send: async () => ({ items: [], total: 0 }) }),
}));
vi.mock("@/lib/api/chat-stream", () => ({
  streamChat: vi.fn(),
  StreamError: class extends Error {},
}));
test("逐段显示和停止", async () => {
  useWorkspace.setState({ baseline: { version: 1, content: "" } as DocumentDTO, activeId: "d" });
  let signal: AbortSignal | undefined;
  vi.mocked(streamChat).mockImplementation(async (_, ask, s, emit) => {
    signal = s;
    expect(ask.context.mode).toBe("document");
    emit("片段");
    await new Promise<void>((resolve) => s.addEventListener("abort", () => resolve()));
  });
  render(<ChatPanel />);
  await screen.findByText(/本文全文/);
  fireEvent.change(screen.getByLabelText("学习问题"), { target: { value: "q" } });
  fireEvent.click(screen.getByText("发送"));
  await screen.findByText("片段");
  fireEvent.click(screen.getByText("停止回答"));
  await waitFor(() => expect(signal?.aborted).toBe(true));
  expect(screen.getByRole("alert")).toHaveTextContent("已停止");
});
