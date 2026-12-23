import { render, screen } from "@testing-library/react";
import { Preview } from "./preview";
test("GFM 表格及原始 HTML 隔离", () => {
  const { container } = render(
    <Preview
      source={
        "|名称|\n|---|\n|Vue|\n\n<script>x</script>\n\n[x](javascript:bad) ![外链](https://example.org)"
      }
    />
  );
  expect(screen.getByRole("table")).toHaveTextContent("Vue");
  expect(container.querySelector("script,img,a")).toBeNull();
});
