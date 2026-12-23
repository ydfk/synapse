import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { SessionGuard } from "./session-guard";
test("未登录不能进入工作区", async () => {
  render(
    <StrictMode>
      <MemoryRouter>
        <Routes>
          <Route element={<SessionGuard />}>
            <Route path="/" element={<p>受保护</p>} />
          </Route>
          <Route path="/auth/login" element={<p>请登录</p>} />
        </Routes>
      </MemoryRouter>
    </StrictMode>
  );
  expect(await screen.findByText("请登录")).toBeInTheDocument();
  expect(screen.queryByText("受保护")).toBeNull();
});
