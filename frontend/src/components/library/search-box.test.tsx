import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SearchBox } from "./search-box";
test("快捷键搜索", () => {
  render(
    <MemoryRouter>
      <SearchBox />
    </MemoryRouter>
  );
  fireEvent.keyDown(window, { key: "k", ctrlKey: true });
  expect(screen.getByLabelText("全局搜索")).toHaveFocus();
});
