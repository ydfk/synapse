import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { MermaidBlock, validDiagram } from "./mermaid-block";
vi.mock("mermaid", () => ({
  default: {
    initialize: vi.fn(),
    render: async (id: string, code: string) => {
      if (code.includes("A-->[")) throw Error("图表无效");
      return { svg: "<svg id='" + id + "'/>" };
    },
  },
}));
test("图表隔离", async () => {
  render(
    <>
      {["graph LR\nA-->B", "flowchart TD\nC-->D", "sequenceDiagram\nA->>B: Hello"].map((code) => (
        <MermaidBlock key={code} code={code} />
      ))}
    </>
  );
  const frames = await screen.findAllByTitle("Mermaid 图表");
  expect(new Set(frames.map((el) => el.getAttribute("srcdoc"))).size).toBe(3);
  for (const f of frames) expect(f).toHaveAttribute("sandbox", "");
});
test("拒绝配置、交互、外链、过长图表", () => {
  for (const part of ["click A", "%%{init}", "<img", "http://example.org", "a".repeat(17000)])
    expect(validDiagram("graph LR\n" + part)).toBe(false);
});

test("语法错误显示源文并关闭库默认错误图", async () => {
  render(<MermaidBlock code={"flowchart LR\nA-->["} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("图表语法错误");
  const { default: mermaid } = await import("mermaid");
  expect(mermaid.initialize).toHaveBeenCalledWith(
    expect.objectContaining({ suppressErrorRendering: true })
  );
});
