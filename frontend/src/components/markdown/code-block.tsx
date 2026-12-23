import { Copy, Check, CodeXml } from "lucide-react";
import { MermaidBlock } from "./mermaid-block";
import { useEffect, useState } from "react";
import { highlight } from "@/lib/markdown/highlighter";
import { useTheme } from "@/components/theme-provider";
export function CodeBlock({ code, language }: { code: string; language: string }) {
  const { theme } = useTheme();
  const [status, setStatus] = useState("复制");
  const [lines, setLines] = useState<Awaited<ReturnType<typeof highlight>>>(null);
  useEffect(() => {
    let active = true;
    setLines(null);
    highlight(code, language, theme === "dark")
      .then((tokens) => {
        if (active) setLines(tokens);
      })
      .catch(() => {
        if (active) setLines(null);
      });
    return () => {
      active = false;
    };
  }, [code, language, theme]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("已复制");
    } catch {
      setStatus("请手动选择代码复制");
    }
  }
  return (
    <div className="code-frame my-4 overflow-hidden rounded-xl border bg-muted/40">
      <div className="flex justify-between px-4 py-2 text-xs text-muted-foreground">
        <span>
          <CodeXml size={15} />
          {language || "文本"}
        </span>
        <button type="button" onClick={copy}>
          {status === "已复制" ? <Check size={14} /> : <Copy size={14} />}
          {status}
        </button>
      </div>
      {language === "mermaid" ? (
        <MermaidBlock code={code} />
      ) : (
        <pre>
          <code>
            {lines
              ? lines.map((line, i) => (
                  <span key={i}>
                    {i > 0 ? "\n" : ""}
                    {line.map((t, j) => (
                      <span key={j} style={{ color: t.color }}>
                        {t.content}
                      </span>
                    ))}
                  </span>
                ))
              : code}
          </code>
        </pre>
      )}
    </div>
  );
}
