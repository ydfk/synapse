import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Login, { returnPath } from "./login";
test("拒绝站外返回地址", () => {
  for (const path of ["https://example.org", "//example.org", "/\\other"])
    expect(returnPath(path)).toBe("/");
  expect(returnPath("/search?q=x")).toBe("/search?q=x");
});
test("注册并登录", async () => {
  const u = userEvent.setup();
  render(
    <MemoryRouter initialEntries={["/auth/login"]}>
      <Routes>
        <Route path="/auth/login" element={<Login />} />
        <Route path="/" element={<p>首页</p>} />
      </Routes>
    </MemoryRouter>
  );
  await u.click(screen.getByText("注册新账户"));
  await u.type(screen.getByLabelText("用户名"), "alice");
  await u.type(screen.getByLabelText("密码"), "sample-test");
  await u.click(screen.getByText("注册"));
  await screen.findByText("注册成功，请登录");
  await u.type(screen.getByLabelText("密码"), "sample-test");
  await u.click(screen.getByText("登录"));
  expect(await screen.findByText("首页")).toBeInTheDocument();
});
