import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Preview } from "@/components/markdown/preview";
import { insertNote } from "@/lib/markdown/insert";
import { distill } from "@/lib/api/methods/assistant";
import { flush } from "@/hooks/use-autosave";
import { useWorkspace } from "@/store/workspace-store";
import type { Note } from "@/lib/api/assistant-types";
export function NotePreview({ turnId, disabled }: { turnId: string; disabled: boolean }) {
  const [note, setNote] = useState<Note & { id: string; revision: number }>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [cursor, setCursor] = useState(false);
  const abort = useRef<(() => void) | null>(null),
    applied = useRef(false);
  const { insertionAnchor: anchor, draftRevision, activeId } = useWorkspace();
  useEffect(() => () => abort.current?.(), []);
  async function generate() {
    if (abort.current) return;
    setBusy(true);
    setError("");
    applied.current = false;
    let stopped = false;
    let cancel = () => {
      stopped = true;
    };
    abort.current = () => cancel();
    try {
      if (!(await flush())) throw new Error("请先保存文档");
      const s = useWorkspace.getState();
      if (stopped || !s.baseline || s.activeId !== activeId) return;
      const request = distill(activeId, s.baseline.version, turnId);
      cancel = () => {
        stopped = true;
        request.abort();
      };
      const response = await request.send();
      if (!stopped) setNote({ ...response, id: activeId, revision: s.draftRevision });
    } catch (e) {
      if (!stopped) setError(e instanceof Error ? e.message : "整理失败");
    } finally {
      if (!stopped) {
        setBusy(false);
        abort.current = null;
      }
    }
  }
  function apply() {
    if (!note || applied.current) return;
    const s = useWorkspace.getState();
    if (
      s.activeId !== note.id ||
      s.draftRevision !== note.revision ||
      s.baseline?.version !== note.documentVersion ||
      s.uploading ||
      s.saveState === "conflict"
    ) {
      setError("文档已变动，请重新整理并确认");
      setNote(undefined);
      return;
    }
    if (
      cursor &&
      (!anchor || anchor.documentId !== activeId || anchor.revision !== draftRevision)
    ) {
      setError("请重新定位光标");
      return;
    }
    try {
      const content = insertNote(s.draft, note.markdown, cursor ? anchor?.end : undefined);
      applied.current = true;
      s.edit(content);
      setNote(undefined);
      setError("");
      setCursor(false);
      void flush().then((ok) => {
        if (!ok && useWorkspace.getState().epoch === s.epoch)
          useWorkspace.setState({ mode: "split" });
      });
    } catch {
      setError("请重新定位光标");
    }
  }
  return (
    <div className="mt-2 grid gap-2">
      {error && <p role="alert">{error}</p>}
      {busy ? (
        <Button
          onClick={() => {
            abort.current?.();
            abort.current = null;
            setBusy(false);
          }}
        >
          取消整理
        </Button>
      ) : !note ? (
        <Button variant="outline" disabled={disabled} onClick={() => void generate()}>
          整理并插入文档
        </Button>
      ) : (
        <>
          <Preview source={note.markdown} />
          <label>
            <input type="checkbox" checked={cursor} onChange={(e) => setCursor(e.target.checked)} />{" "}
            插入光标处（默认追加末尾）
          </label>
          <Button onClick={apply}>确认插入</Button>
          <Button
            variant="ghost"
            onClick={() => {
              setNote(undefined);
              setCursor(false);
            }}
          >
            取消
          </Button>
        </>
      )}
    </div>
  );
}
