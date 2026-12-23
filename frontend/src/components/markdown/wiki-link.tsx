import { createContext, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLibrary } from "@/store/library-store";
import { useWorkspace } from "@/store/workspace-store";
import { flush } from "@/hooks/use-autosave";
import type { Wiki } from "@/lib/markdown/wiki";
import type { DocRef, FolderDTO, Relations } from "@/lib/api/library-types";
import { DocumentDialog, type ChildDraft } from "@/components/library/document-dialog";
export const RelationContext = createContext<Relations | undefined>(undefined);
export function folderPath(folders: FolderDTO[], id: string | null): string {
  const folder = folders.find((f) => f.id === id);
  return folder ? folderPath(folders, folder.parentId) + folder.name + "/" : "/";
}
export function WikiLink({ link }: { link: Wiki }) {
  const { folders, documents } = useLibrary();
  const { mode, baseline, draft, draftRevision } = useWorkspace();
  const relations = useContext(RelationContext);
  const [select, setSelect] = useState(false),
    [child, setChild] = useState<ChildDraft>(),
    [error, setError] = useState("");
  const navigate = useNavigate();
  const known =
    baseline?.content === draft
      ? relations?.outgoing.find((o) => o.kind === link.kind && o.key === link.key)
      : undefined;
  const candidates =
    known?.candidates ??
    documents.filter((d) => (link.kind === "id" ? d.id : d.title.toLowerCase()) === link.key);
  async function choose(target?: DocRef, pin = false) {
    if (!baseline) return;
    setError("");
    if (!(await flush())) {
      setError("请先保存");
      return;
    }
    const s = useWorkspace.getState();
    if (s.activeId !== baseline.id || !s.baseline || draftRevision !== s.draftRevision) return;
    if (!target) {
      if (!candidates.length && link.kind === "title")
        setChild({
          title: link.label,
          content: "",
          folderId: baseline.folderId,
          parentId: baseline.id,
          version: s.baseline.version,
        });
      else if (candidates.length > 1) setSelect(true);
      return;
    }
    if (pin) {
      if (!confirm("将此处改为永久 ID 双链？")) return;
      s.edit(draft.slice(0, link.start) + "[[id:" + target.id + "]]" + draft.slice(link.end));
      setSelect(false);
      await flush();
      return;
    }
    setSelect(false);
    navigate("/documents/" + target.id);
  }
  const missing = link.kind === "id" && !candidates.length;
  return (
    <>
      <button
        disabled={missing}
        className="cursor-pointer text-sky-700 underline decoration-dotted underline-offset-4 disabled:text-muted-foreground dark:text-sky-300"
        onClick={() => void choose(candidates.length === 1 ? candidates[0] : undefined)}
      >
        {link.kind === "id" ? (candidates[0]?.title ?? "目标已删除") : link.label}
        {!missing && candidates.length === 0 ? " ＋" : ""}
      </button>
      {error && <span role="alert">{error}</span>}
      {select && (
        <Dialog open onOpenChange={setSelect}>
          <DialogContent>
            <DialogTitle>选择同名文档</DialogTitle>
            <DialogDescription>按目录和文档标识区分目标</DialogDescription>
            {candidates.map((d) => (
              <div className="flex flex-wrap gap-2" key={d.id}>
                <Button className="h-auto whitespace-normal" onClick={() => void choose(d)}>
                  {folderPath(folders, d.folderId)}
                  {d.title} · {d.id.slice(0, 8)}
                </Button>
                {mode === "split" && (
                  <Button variant="outline" onClick={() => void choose(d, true)}>
                    固定此目标
                  </Button>
                )}
              </div>
            ))}
          </DialogContent>
        </Dialog>
      )}
      {child && <DocumentDialog child={child} onDismiss={() => setChild(undefined)} />}
    </>
  );
}
