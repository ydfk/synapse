import { render, screen } from "@testing-library/react";
import { useWorkspace } from "@/store/workspace-store";
import { HighlightsPanel } from "./highlights-panel";
import { Preview } from "./preview";
test("速览和渲染共享定位", () => {
  const draft = "==这句==\n\n> [!重点]\n> 这一段";
  useWorkspace.setState({ draft });
  const { container } = render(
    <>
      <Preview source={draft} />
      <HighlightsPanel close={() => {}} />
    </>
  );
  expect(container.querySelector("mark")?.id).toBe("point-0");
  expect(container.querySelector("aside")?.textContent).toContain("这一段");
  expect(screen.getAllByRole("button")).toHaveLength(2);
});
