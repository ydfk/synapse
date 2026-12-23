import { vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SettingsDialog } from "./settings-dialog";
const config = {
  version: 1,
  baseUrl: "https://a.org",
  modelName: "m",
  allowedBaseUrls: ["https://a.org", "https://b.org"],
  hasApiKey: true,
  encryptionReady: true,
};
vi.mock("@/lib/api/methods/assistant", () => ({
  getAISettings: () => ({ send: async () => config }),
  saveAISettings: async () => config,
}));
test("换域、新 Key 清理及触发器焦点", async () => {
  render(
    <MemoryRouter>
      <SettingsDialog />
    </MemoryRouter>
  );
  const trigger = screen.getByText("AI 设置");
  fireEvent.click(trigger);
  fireEvent.change(await screen.findByLabelText("Base URL"), {
    target: { value: "https://b.org" },
  });
  fireEvent.click(screen.getByText("保存配置"));
  await screen.findByText(/输入新的 Key/);
  fireEvent.change(screen.getByLabelText("API Key"), { target: { value: "sentinel" } });
  fireEvent.click(screen.getByText("保存配置"));
  await screen.findByText("已保存");
  expect(screen.getByLabelText("API Key")).toHaveValue("");
  fireEvent.click(screen.getByText("Close"));
  await waitFor(() => expect(trigger).toHaveFocus());
  config.encryptionReady = false;
  fireEvent.click(trigger);
  await screen.findByText(/ai.master_key/);
  expect(screen.getByLabelText("API Key")).toHaveValue("");
});
