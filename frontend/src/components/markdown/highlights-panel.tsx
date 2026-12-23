import { useMemo, useState } from "react";
import { useWorkspace } from "@/store/workspace-store";
import { extractPoints, kinds, type Point } from "@/lib/markdown/annotations";
export function HighlightsPanel({ close }: { close: () => void }) {
  const draft = useWorkspace((s) => s.draft);
  const points = useMemo(() => extractPoints(draft), [draft]);
  const [kind, setKind] = useState("");
  function locate(p: Point) {
    if (window.innerWidth < 1280) close();
    requestAnimationFrame(() => {
      const el = document.getElementById(p.id);
      if (el) {
        el.tabIndex = -1;
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "center" });
        el.classList.add("ring-2");
        setTimeout(() => el.classList.remove("ring-2"), 1200);
      }
      const text = document.querySelector<HTMLTextAreaElement>(
        'textarea[aria-label="Markdown 源码"]'
      );
      if (text) {
        text.setSelectionRange(p.offset, p.offset);
        text.scrollTop = (p.startLine - 1) * 24;
      }
    });
  }
  return (
    <div className="space-y-4">
      <select
        aria-label="筛选重点"
        className="w-full rounded-lg border bg-background p-2"
        value={kind}
        onChange={(e) => setKind(e.target.value)}
      >
        <option value="">全部标记（{points.length}）</option>
        {kinds.map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      {!points.length && (
        <p className="select-text text-sm text-muted-foreground">试试在源码中输入 ==重点高亮==</p>
      )}
      {points
        .filter((p) => !kind || p.kind === kind)
        .map((p) => (
          <button
            key={p.id}
            className="block w-full rounded-xl border p-3 text-left hover:bg-accent"
            onClick={() => locate(p)}
          >
            <span className="text-xs text-muted-foreground">
              {p.kind} · 第 {p.startLine} 行
            </span>
            <p className="mt-2 break-all">{p.text}</p>
          </button>
        ))}
    </div>
  );
}
