import { useImagePaste } from "@/hooks/use-image-paste";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/store/workspace-store";
export function SourceEditor({ editor }: { editor: React.RefObject<HTMLTextAreaElement | null> }) {
  const paste = useImagePaste();
  const { edit, draft, uploading } = useWorkspace();
  return (
    <Textarea
      ref={editor}
      onPaste={paste}
      readOnly={uploading}
      aria-busy={uploading}
      spellCheck={false}
      aria-label="Markdown 源码"
      value={draft}
      onChange={(e) => edit(e.target.value)}
      className="h-full min-h-0 resize-none bg-background p-5 font-mono text-sm leading-6"
    />
  );
}
