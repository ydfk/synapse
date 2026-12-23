import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { DocumentDialog } from "./document-dialog";
import { setAccessToken } from "@/lib/api/transport";
import { listDocuments } from "@/lib/api/methods/library";
test("创建带标签文档并跳转", async () => {
  setAccessToken("mock");
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<DocumentDialog />} />
        <Route path="/documents/:id" element={<p>阅读</p>} />
      </Routes>
    </MemoryRouter>
  );
  await user.click(screen.getByText("新建文档"));
  await user.type(screen.getByLabelText("标题"), "Vue");
  await user.type(screen.getByLabelText("标签"), "a,b");
  await user.click(screen.getByText("保存"));
  expect(await screen.findByText("阅读")).toBeInTheDocument();
  expect((await listDocuments().send()).items[0].tags).toHaveLength(2);
});
