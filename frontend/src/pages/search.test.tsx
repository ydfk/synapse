import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { setAccessToken } from "@/lib/api/transport";
import { createDocument } from "@/lib/api/methods/library";
import SearchPage from "./search";
test("按 URL 搜索 C#", async () => {
  setAccessToken("mock");
  await createDocument({
    title: "示例",
    content: "C#",
    folderId: null,
    parentId: null,
    tagNames: [],
  }).send();
  render(
    <MemoryRouter initialEntries={["/search?q=C%23"]}>
      <SearchPage />
    </MemoryRouter>
  );
  expect(await screen.findByText("示例")).toBeInTheDocument();
});
