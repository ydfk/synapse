import { useState } from "react";
import { GlassSurface } from "@/components/layout/glass-surface";
import { MasteryControl } from "@/components/review/mastery-control";
import { flush } from "@/hooks/use-autosave";
import { useWorkspace } from "@/store/workspace-store";
import { useDocumentShortcuts } from "@/hooks/use-document-shortcuts";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Download,
  PencilLine,
  BookOpen,
  Network,
  Sparkles,
  Highlighter,
  ChevronDown,
  FileText,
  FileArchive,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportDocument } from "@/lib/api/methods/library";
import type { DocumentDTO } from "@/lib/api/library-types";
import { DocumentDialog, NewChild } from "./document-dialog";
export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[\\/:*?"<>|]/g, "-");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function DocumentToolbar({ doc }: { doc: DocumentDTO }) {
  const [more, setMore] = useState(false);
  const { mode, toggleMode, saveState, saveError, draft } = useWorkspace();
  async function toggle() {
    if (mode === "read" || (await flush())) toggleMode();
  }
  useDocumentShortcuts(toggle, () => void flush());
  async function download(format: "md" | "zip") {
    try {
      if (!(await flush())) return;
      downloadBlob(await exportDocument(doc.id, format), doc.title + "." + format);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "导出失败");
    }
  }
  return (
    <div className="note-tools sticky top-3 z-10">
      <div className="tools-inner isolate flex flex-wrap items-center gap-1 p-2">
        <GlassSurface variant="toolbar" />
        <Button className="edit-switch" onClick={toggle} title="Ctrl / ⌘ + E">
          {mode === "read" ? (
            <>
              <PencilLine />
              编辑
            </>
          ) : (
            <>
              <BookOpen />
              返回阅读
            </>
          )}
        </Button>
        {mode === "split" && (
          <>
            <span role="status" className="text-xs">
              {
                {
                  clean: "",
                  dirty: "待保存",
                  saving: "正在保存",
                  saved: "已保存",
                  error: saveError,
                  conflict: "版本冲突",
                }[saveState]
              }
            </span>
            <Button variant="ghost" onClick={() => void flush()}>
              保存
            </Button>
            {(saveState === "error" || saveState === "conflict") && (
              <Button onClick={() => downloadBlob(new Blob([draft]), "本地草稿.md")}>
                下载草稿
              </Button>
            )}
          </>
        )}
        <span className="toolbar-spacer" />
        <Button
          className="assistant-trigger relative isolate"
          variant="ghost"
          aria-expanded={useWorkspace.getState().drawerTab === "chat"}
          onClick={() => useWorkspace.setState({ drawerTab: "chat" })}
        >
          <GlassSurface variant="action" />
          <Sparkles />
          AI 伴学
        </Button>
        <Button
          className="md:hidden"
          variant="ghost"
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          更多
        </Button>
        <div
          className={
            more
              ? "flex max-h-[45dvh] w-full flex-wrap gap-2 overflow-auto md:contents"
              : "hidden md:contents"
          }
        >
          <div className="tool-review">
            <MasteryControl doc={doc} />
          </div>
          <NewChild />
          <Button variant="ghost" onClick={() => useWorkspace.setState({ drawerTab: "relations" })}>
            <Network />
            关联
          </Button>
          {mode === "read" && <DocumentDialog doc={doc} />}

          <Button
            variant="ghost"
            onClick={() => useWorkspace.setState({ drawerTab: "highlights" })}
          >
            <Highlighter />
            重点速览
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost">
                <Download />
                导出
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void download("md")}>
                <FileText />
                导出 .md
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void download("zip")}>
                <FileArchive />
                含图离线包 .zip
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
