import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { RelationContext } from "@/components/markdown/wiki-link";
import { RelationsPanel } from "./relations-panel";
test("来源子项和失效链接", () => {
  const doc = { id: "a", title: "父", folderId: null };
  render(
    <MemoryRouter>
      <RelationContext.Provider
        value={{
          parent: doc,
          children: [{ ...doc, title: "子" }],
          backlinks: [],
          outgoing: [{ kind: "id", status: "missing", label: "", key: "b", candidates: [] }],
        }}
      >
        <RelationsPanel />
      </RelationContext.Provider>
    </MemoryRouter>
  );
  expect(screen.getByText("目标已删除")).toBeVisible();
  expect(screen.getByText("/父")).toHaveAttribute("href", "/documents/a");
  expect(screen.getByText("/子")).toBeVisible();
});
