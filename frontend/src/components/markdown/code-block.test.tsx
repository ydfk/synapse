import { vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { highlight } from "@/lib/markdown/highlighter";
import { Preview } from "./preview";
test("各语言标记", async () => {
  for (const lang of ["vue", "js", "ts", "go", "java", "c#", "sql"]) {
    const lines = await highlight(
      lang === "vue"
        ? "<template></template>"
        : lang === "sql"
          ? "select * from notes"
          : "int a = 1",
      lang,
      false
    );
    expect(lines?.[0].some((token) => token.color)).toBe(true);
  }
}, 15000);
test("未知语言与剪贴板拒绝", async () => {
  const writeText = vi.fn().mockRejectedValueOnce(Error());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  render(<Preview source={"~~~unknown\n  原始代码\n~~~"} />);
  fireEvent.click(screen.getByText("复制"));
  expect(await screen.findByText("请手动选择代码复制")).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith("  原始代码");
});
