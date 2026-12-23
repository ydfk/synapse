import { act, render, screen } from "@testing-library/react";
import { GlassSurface, setGlassMotion, motionEnabled } from "./glass-surface";
test("独立装饰层，关闭动效不卸载输入", () => {
  const { container } = render(
    <div>
      <GlassSurface variant="dialog" />
      <input defaultValue="草稿" />
    </div>
  );
  const input = screen.getByRole("textbox");
  input.focus();
  act(() => setGlassMotion(false));
  expect(motionEnabled()).toBe(false);
  expect(container.querySelector("[data-glass]")).toHaveAttribute("aria-hidden", "true");
  expect(input).toHaveFocus();
  expect(input).toHaveValue("草稿");
  act(() => setGlassMotion(true));
});
