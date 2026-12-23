import { GlassSurface } from "@/components/layout/glass-surface";
import { useState } from "react";
import { FolderPlus, Ellipsis } from "lucide-react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLibrary } from "@/store/library-store";
import { createFolder, replaceFolder, deleteFolder } from "@/lib/api/methods/library";
import type { FolderDTO } from "@/lib/api/library-types";
export function folderPath(folders: FolderDTO[], id: string | null) {
  const names: string[] = [];
  while (id) {
    const next = folders.find((f) => f.id === id);
    if (!next) break;
    names.unshift(next.name);
    id = next.parentId;
  }
  return names.join(" / ") || "根目录";
}
export function FolderSelect({
  value,
  onChange,
  exclude,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  exclude?: string;
}) {
  const folders = useLibrary((s) => s.folders);
  function allowed(id: string | null) {
    while (id) {
      if (id === exclude) return false;
      id = folders.find((f) => f.id === id)?.parentId ?? null;
    }
    return true;
  }
  return (
    <label className="grid gap-2 text-sm">
      所属目录
      <select
        className="h-10 w-full rounded-md border bg-background px-2"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
      >
        <option value="">根目录</option>
        {folders
          .filter((f) => allowed(f.id))
          .map((f) => (
            <option key={f.id} value={f.id}>
              {folderPath(folders, f.id)}
            </option>
          ))}
      </select>
    </label>
  );
}
export function FolderDialog({ folder }: { folder?: FolderDTO }) {
  const [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [parentId, setParent] = useState(folder?.parentId ?? null);
  const title = folder ? "管理目录" : "新建目录";
  async function submit(form: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const input = {
        name: String(form.get("name")),
        position: Number(form.get("position")),
        parentId,
      };
      if (!folder) await createFolder(input).send();
      else if (form.get("action") === "delete") {
        if (!confirm("确认删除空目录？")) return;
        await deleteFolder(folder.id, folder.version).send();
      } else await replaceFolder(folder.id, { ...input, version: folder.version }).send();
      setOpen(false);
      await useLibrary.getState().reloadTree();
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
        setOpen(v);
        setError("");
        setParent(folder?.parentId ?? null);
      }}
    >
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" aria-label={title + (folder?.name ?? "")}>
          {folder ? <Ellipsis /> : <FolderPlus />}
        </Button>
      </DialogTrigger>
      <DialogContent className="isolate">
        <GlassSurface variant="dialog" />
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>选择上级目录，序号小的排在前面。</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter));
          }}
        >
          <label className="grid gap-2 text-sm">
            名称
            <Input required name="name" maxLength={80} defaultValue={folder?.name} />
          </label>
          <FolderSelect value={parentId} onChange={setParent} exclude={folder?.id} />
          <label className="grid gap-2 text-sm">
            序号
            <Input
              required
              type="number"
              min={0}
              max={1000000}
              name="position"
              defaultValue={folder?.position ?? 0}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <DialogFooter>
            <Button disabled={busy}>保存</Button>
            {folder && (
              <Button disabled={busy} variant="destructive" name="action" value="delete">
                删除
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
