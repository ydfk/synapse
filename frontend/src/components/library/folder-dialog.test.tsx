import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FolderDialog } from "./folder-dialog";
import { createFolder } from "@/lib/api/methods/library";
import { setAccessToken } from "@/lib/api/transport";
test("冲突保留表单", async () => {
  setAccessToken("mock");
  await createFolder({ name: "Vue", parentId: null, position: 0 }).send();
  const user = userEvent.setup();
  render(<FolderDialog />);
  await user.click(screen.getByLabelText("新建目录"));
  await user.type(screen.getByLabelText("名称"), "vue");
  await user.click(screen.getByText("保存"));
  expect(await screen.findByRole("alert")).toHaveTextContent("目录重名");
  expect(screen.getByLabelText("名称")).toHaveValue("vue");
});
