import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DocumentDialog, type ChildDraft } from "@/components/library/document-dialog";
import { recommend, generateDraft } from "@/lib/api/methods/assistant";
import { flush } from "@/hooks/use-autosave";
import { useWorkspace } from "@/store/workspace-store";
import type { Topics } from "@/lib/api/assistant-types";
export function Recommendations({ disabled }: { disabled: boolean }) {
  const [topics, setTopics] = useState<Topics>(),
    [child, setChild] = useState<ChildDraft>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const abort = useRef<(() => void) | null>(null);
  useEffect(() => () => abort.current?.(), []);
  async function run(title?: string) {
    if (abort.current) return;
    let stopped = false;
    let cancel = () => {
      stopped = true;
    };
    abort.current = () => cancel();
    setBusy(true);
    setError("");
    try {
      if (!(await flush())) throw new Error("请先保存文档");
      const doc = useWorkspace.getState().baseline;
      if (!doc || stopped) return;
      if (title && doc.version !== topics?.documentVersion) {
        setTopics(undefined);
        throw new Error("版本变化，请重新推荐");
      }
      const request = title
        ? generateDraft(doc.id, doc.version, title)
        : recommend(doc.id, doc.version);
      cancel = () => {
        stopped = true;
        request.abort();
      };
      const result = await request.send();
      if (stopped) return;
      if (result.documentVersion !== useWorkspace.getState().baseline?.version)
        throw new Error("版本变化，请重新推荐");
      if ("items" in result) setTopics(result);
      else setChild({ ...result, parentId: doc.id, folderId: doc.folderId, version: doc.version });
    } catch (e) {
      if (!stopped) setError(e instanceof Error ? e.message : "生成失败");
    } finally {
      if (!stopped) {
        abort.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <div className="grid gap-2 border-t pt-4">
      <p className="text-muted-foreground">
        推荐及草稿将发送本文全文，整理仅发送指定问答。请核实生成内容。
      </p>
      {busy ? (
        <Button
          onClick={() => {
            abort.current?.();
            abort.current = null;
            setBusy(false);
          }}
        >
          取消生成
        </Button>
      ) : (
        <Button variant="outline" disabled={disabled} onClick={() => void run()}>
          AI 发散推荐
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
      {topics?.items.map((t) => (
        <div key={t.title}>
          <Button
            className="h-auto w-full justify-start whitespace-normal"
            variant="secondary"
            disabled={disabled || busy}
            onClick={() => void run(t.title)}
          >
            {t.title}
          </Button>
          <p>{t.reason}</p>
        </div>
      ))}
      {child && <DocumentDialog child={child} onDismiss={() => setChild(undefined)} />}
    </div>
  );
}
