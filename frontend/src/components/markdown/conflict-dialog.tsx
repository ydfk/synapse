import { useEffect, useState } from "react";
import { Dialog, DialogTitle, DialogDescription, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getDocument } from "@/lib/api/methods/library";
import type { DocumentDTO } from "@/lib/api/library-types";
import { useWorkspace } from "@/store/workspace-store";
import { flush } from "@/hooks/use-autosave";
import { downloadBlob } from "@/components/library/document-toolbar";
export function ConflictDialog() {
  const { activeId, draft, saveState } = useWorkspace();
  const [remote, setRemote] = useState<DocumentDTO>();
  const [text, setText] = useState(draft);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (saveState !== "conflict") return;
    let active = true;
    setText(draft);
    setRemote(undefined);
    setFailed(false);
    getDocument(activeId)
      .send()
      .then((doc) => {
        if (active) setRemote(doc);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [activeId, saveState, draft, retry]);
  function apply(merge: boolean) {
    if (!remote) return;
    useWorkspace.setState({
      baseline: remote,
      draft: merge ? text : remote.content,
      saveState: merge ? "dirty" : "clean",
      saveError: "",
    });
    if (merge) void flush();
  }
  return (
    <Dialog open={saveState === "conflict"}>
      <DialogContent className="sm:max-w-3xl [&>button]:hidden">
        <DialogTitle>文档已在其他页面更新</DialogTitle>
        <DialogDescription>比较两份内容，在本地稿中合并后保存。</DialogDescription>
        <div className="grid gap-3 md:grid-cols-2">
          <label>
            本地稿
            <Textarea className="h-60" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <label>
            服务器稿
            <Textarea className="h-60" readOnly value={remote?.content ?? ""} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => downloadBlob(new Blob([text]), "本地稿.md")}>
            下载本地稿
          </Button>
          {failed && <Button onClick={() => setRetry(retry + 1)}>重新加载</Button>}
          <Button
            variant="outline"
            onClick={() => {
              if (!confirm("确认放弃本地修改？")) return;
              if (remote) apply(false);
              else
                useWorkspace.setState({
                  draft: useWorkspace.getState().baseline?.content ?? "",
                  saveState: "clean",
                });
            }}
          >
            放弃本地修改
          </Button>
          <Button disabled={!remote} onClick={() => apply(true)}>
            保存合并结果
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
