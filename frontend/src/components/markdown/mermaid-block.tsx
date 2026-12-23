import { useEffect, useState } from "react";
const forbidden =
  /%%\s*\{|---|\b(?:click|href|link|links|javascript|data|file|https?|url|callback)\b|<\s*\w|@\{|\/\//i;
export function validDiagram(source: string) {
  return (
    new TextEncoder().encode(source).length <= 16384 &&
    /^\s*(?:graph|flowchart|sequenceDiagram)\b/.test(source) &&
    !forbidden.test(source)
  );
}
let sequence = 0;
async function diagram(code: string) {
  if (!validDiagram(code)) throw Error();
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({
    startOnLoad: false,
    suppressErrorRendering: true,
    securityLevel: "strict",
    htmlLabels: false,
    flowchart: { htmlLabels: false },
  });
  const { svg } = await mermaid.render("synapseChart" + ++sequence, code);
  if (/<foreignObject|<script/i.test(svg)) throw Error();
  return (
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><style>body{margin:0;background:white}svg{width:100%;height:auto}</style>` +
    svg
  );
}
export function MermaidBlock({ code }: { code: string }) {
  const [frame, setFrame] = useState<string | null>("");
  useEffect(() => {
    let active = true;
    setFrame("");
    const timer = setTimeout(
      () =>
        diagram(code)
          .then((v) => {
            if (active) setFrame(v);
          })
          .catch(() => {
            if (active) setFrame(null);
          }),
      180
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [code]);
  if (frame === null)
    return (
      <>
        <p role="alert">图表语法错误或含不支持的指令</p>
        <pre>{code}</pre>
      </>
    );
  return frame ? (
    <iframe sandbox="" title="Mermaid 图表" className="h-80 w-full" srcDoc={frame} />
  ) : (
    <p>绘制中…</p>
  );
}
