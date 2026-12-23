import { GlassSurface } from "@/components/layout/glass-surface";
import { flush } from "@/hooks/use-autosave";
import { Preview } from "@/components/markdown/preview";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FilePlus, FilePlus2, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { createDocument, replaceDocument, deleteDocument } from "@/lib/api/methods/library";
import type { DocumentDTO } from "@/lib/api/library-types";
import { useWorkspace } from "@/store/workspace-store";
import { refreshCatalog, useLibrary } from "@/store/library-store";
import { FolderSelect } from "./folder-dialog";
export type ChildDraft = {
  title: string;
  content: string;
  folderId: string | null;
  parentId: string;
  version: number;
};
export function DocumentDialog({
  doc,
  child,
  onDismiss,
}: {
  doc?: DocumentDTO;
  child?: ChildDraft;
  onDismiss?: () => void;
}) {
  const [content, setContent] = useState(child?.content ?? "");
  const [open, setOpen] = useState(!!child),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [folderId, setFolder] = useState(doc?.folderId ?? child?.folderId ?? null);
  const [tags, setTags] = useState("");
  const existing = useLibrary((s) => s.tags);
  const navigate = useNavigate();
  const title = child ? "创建关联子文档" : doc ? "文档设置" : "新建文档";
  const tagNames = tags
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
  async function save(form: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const input = {
        title: String(form.get("title")),
        folderId,
        tagNames,
        content: doc?.content ?? String(form.get("content") ?? ""),
      };
      if (!doc) {
        if (child) {
          if (!(await flush())) throw new Error("请先保存来源文档");
          const source = useWorkspace.getState().baseline;
          if (source?.id !== child.parentId || source.version !== child.version)
            throw new Error("来源已变化，请重新创建");
        }
        const created = await createDocument({
          ...input,
          parentId: child?.parentId ?? null,
        }).send();
        navigate("/documents/" + created.id);
      } else if (form.get("action") === "delete") {
        if (!confirm("永久删除本文及其附件、聊天与复习记录？")) return;
        await deleteDocument(doc.id, doc.version).send();
        navigate("/");
      } else {
        const updated = await replaceDocument(doc.id, { ...input, version: doc.version }).send();
        useWorkspace.getState().accept(updated);
      }
      setOpen(false);
      onDismiss?.();
      await refreshCatalog();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (busy) return;
        setOpen(v);
        if (!v) {
          onDismiss?.();
          setContent("");
        }
        setFolder(doc?.folderId ?? child?.folderId ?? null);
        setTags(doc?.tags.map((t) => t.name).join(", ") ?? "");
        setError("");
      }}
    >
      {!child && (
        <DialogTrigger asChild>
          <Button
            variant={doc ? "ghost" : "default"}
            title={title}
            aria-label={title}
            className={doc ? "doc-settings" : "new-note"}
          >
            {doc ? <Settings2 /> : <FilePlus />}
            <span>{title}</span>
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90svh] isolate overflow-y-auto">
        <GlassSurface variant="dialog" />
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>选择目录，并用逗号分隔多个标签。</DialogDescription>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save(new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter));
          }}
        >
          <label className="grid gap-2 text-sm">
            标题
            <Input
              name="title"
              required
              maxLength={160}
              defaultValue={doc?.title ?? child?.title}
            />
          </label>
          <FolderSelect value={folderId} onChange={setFolder} />
          <label className="grid gap-2 text-sm">
            标签
            <Input value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-1">
            {existing.map((t) => {
              const active = tagNames.includes(t.name);
              return (
                <Button
                  type="button"
                  size="sm"
                  key={t.id}
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  onClick={() =>
                    setTags(
                      (active ? tagNames.filter((n) => n !== t.name) : [...tagNames, t.name]).join(
                        ", "
                      )
                    )
                  }
                >
                  {t.name}
                </Button>
              );
            })}
          </div>
          {!doc && (
            <label className="grid gap-2 text-sm">
              Markdown 正文
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                name="content"
                className="min-h-36 font-mono"
              />
            </label>
          )}
          {child && <Preview source={content} />}
          {error && <p role="alert">{error}</p>}
          <DialogFooter>
            <Button disabled={busy}>保存</Button>
            {doc && (
              <Button disabled={busy} name="action" value="delete" variant="destructive">
                删除
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NewChild() {
  const [child, setChild] = useState<ChildDraft>();
  async function start() {
    const { activeId } = useWorkspace.getState();
    if (!(await flush())) return;
    const doc = useWorkspace.getState().baseline;
    if (doc && doc.id === activeId)
      setChild({
        title: "",
        content: "",
        folderId: doc.folderId,
        parentId: doc.id,
        version: doc.version,
      });
  }
  return (
    <>
      <Button variant="ghost" onClick={() => void start()}>
        <FilePlus2 />
        新建关联
      </Button>
      {child && <DocumentDialog child={child} onDismiss={() => setChild(undefined)} />}
    </>
  );
}
