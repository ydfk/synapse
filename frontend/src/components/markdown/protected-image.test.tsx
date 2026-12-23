import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ProtectedImage } from "./protected-image";
vi.mock("@/lib/api/methods/media", () => ({
  managedImage: /^\/api/,
  readImage: async () => new Blob(),
}));
test("释放临时 URL", async () => {
  URL.createObjectURL = vi.fn(() => "blob:local");
  URL.revokeObjectURL = vi.fn();
  const { unmount } = render(<ProtectedImage src="/api/images/1" alt="示意图" />);
  expect(await screen.findByRole("img")).toHaveAttribute("src", "blob:local");
  unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:local");
});
