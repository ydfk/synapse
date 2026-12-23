import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";

test("shows Magic UI entry", () => {
  render(
    <MemoryRouter>
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    </MemoryRouter>
  );

  expect(screen.getByText("Magic UI")).toBeInTheDocument();
});

test("工作区侧栏保留独立装饰层", () => {
  const { container } = render(
    <MemoryRouter>
      <SidebarProvider>
        <AppSidebar workspace />
      </SidebarProvider>
    </MemoryRouter>
  );
  expect(container.querySelector('[data-glass="sidebar"]')).toHaveAttribute("aria-hidden", "true");
  expect(screen.getByText("学习首页")).toBeVisible();
});
