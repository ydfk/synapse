import { useSyncScroll } from "@/hooks/use-sync-scroll";
import { useState } from "react";
import { useWorkspace } from "@/store/workspace-store";
import { Preview } from "./preview";
import { SourceEditor } from "./source-editor";
import { Button } from "@/components/ui/button";
export function DocumentCanvas() {
  const { draft, mode } = useWorkspace();
  const [preview, setPreview] = useState(false);
  const { editor, viewer } = useSyncScroll(mode === "split");
  if (mode === "read")
    return (
      <div className="min-w-0 py-6">
        {draft ? (
          <Preview wiki source={draft} />
        ) : (
          <p className="text-muted-foreground">正文为空</p>
        )}
      </div>
    );
  return (
    <div className="@container py-4">
      <div className="mb-2 flex gap-2 @min-[760px]:hidden">
        {["源码", "预览"].map((name, i) => (
          <Button
            key={name}
            aria-pressed={preview === !!i}
            variant={preview === !!i ? "default" : "outline"}
            onClick={() => setPreview(!!i)}
          >
            {name}
          </Button>
        ))}
      </div>
      <div className="grid h-[max(65svh,calc(100dvh-340px))] min-h-80 grid-cols-1 grid-rows-1 gap-4 @min-[760px]:grid-cols-2">
        <div className={preview ? "hidden @min-[760px]:block" : ""}>
          <SourceEditor editor={editor} />
        </div>
        <div
          ref={viewer}
          data-preview-scroll
          className={
            "overflow-auto rounded-xl border p-5 " + (preview ? "" : "hidden @min-[760px]:block")
          }
        >
          <Preview wiki source={draft} />
        </div>
      </div>
    </div>
  );
}
