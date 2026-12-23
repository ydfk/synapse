import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/store/workspace-store";
import { uploadImage } from "@/lib/api/methods/media";
export function useImagePaste() {
  const id = useWorkspace((s) => s.activeId);
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = null;
      if (useWorkspace.getState().activeId === id) useWorkspace.setState({ uploading: false });
    },
    [id]
  );
  return (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    e.preventDefault();
    const editor = e.currentTarget;
    async function paste() {
      const start = useWorkspace.getState();
      if (start.activeId !== id || pending.current || !editor.isConnected) return;
      const position = editor.selectionStart;
      const controller = new AbortController();
      pending.current = controller;
      useWorkspace.setState({ uploading: true });
      try {
        const links: string[] = [];
        for (const file of files) {
          const asset = await uploadImage(id, file, controller.signal);
          if (controller.signal.aborted) return;
          links.push("![图片](" + asset.url + ")");
        }
        const latest = useWorkspace.getState();
        if (latest.epoch !== start.epoch || latest.draftRevision !== start.draftRevision) {
          toast.error("文档已修改，请重新选择插入位置");
          return;
        }
        const insertion = links.join("\n");
        latest.edit(start.draft.slice(0, position) + insertion + start.draft.slice(position));
        requestAnimationFrame(() =>
          editor.setSelectionRange(position + insertion.length, position + insertion.length)
        );
      } catch (err) {
        if (!controller.signal.aborted)
          toast.error(err instanceof Error ? err.message : "上传失败", {
            action: { label: "重试", onClick: () => void paste() },
          });
      } finally {
        if (controller === pending.current) {
          pending.current = null;
          useWorkspace.setState({ uploading: false });
        }
      }
    }
    void paste();
  };
}
