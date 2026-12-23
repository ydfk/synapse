import { useEffect } from "react";
import { ApiError } from "@/lib/api";
import { replaceDocument } from "@/lib/api/methods/library";
import { useWorkspace } from "@/store/workspace-store";
const current = useWorkspace.getState;
const update = useWorkspace.setState;
let flight: { epoch: number; result: Promise<boolean> } | undefined;
export function unsaved() {
  const s = current();
  return (
    s.uploading || (!!s.baseline && (s.draft !== s.baseline.content || flight?.epoch === s.epoch))
  );
}
async function drain(epoch: number) {
  while (current().epoch === epoch) {
    const { baseline, draft, saveState } = current();
    if (saveState === "conflict") return false;
    if (!baseline || draft === baseline.content) {
      update({ saveState: "saved", saveError: "" });
      return true;
    }
    update({ saveState: "saving", saveError: "" });
    try {
      const saved = await replaceDocument(baseline.id, {
        version: baseline.version,
        content: draft,
        title: baseline.title,
        folderId: baseline.folderId,
        tagNames: baseline.tags.map((t) => t.name),
      }).send();
      if (current().epoch !== epoch) return false;
      const newer = current().baseline;
      if (newer && newer.reviewVersion > saved.reviewVersion) {
        const { mastery, reviewVersion, reviewStep, lastReviewAt, nextReviewAt } = newer;
        Object.assign(saved, { mastery, reviewVersion, reviewStep, lastReviewAt, nextReviewAt });
      }
      update({ baseline: saved });
    } catch (e) {
      if (current().epoch === epoch)
        update({
          saveState: e instanceof ApiError && e.status === 409 ? "conflict" : "error",
          saveError: e instanceof Error ? e.message : "保存失败",
        });
      return false;
    }
  }
  return false;
}
export function flush() {
  if (current().uploading) return Promise.resolve(false);
  const { epoch } = current();
  if (flight?.epoch === epoch) return flight.result;
  const result = drain(epoch).finally(() => {
    if (flight?.result === result) flight = undefined;
  });
  flight = { epoch, result };
  return result;
}
export function useAutosave() {
  const revision = useWorkspace((s) => s.draftRevision);
  const epoch = useWorkspace((s) => s.epoch);
  useEffect(() => {
    if (current().saveState !== "dirty") return;
    const timer = setTimeout(() => void flush(), 800);
    return () => clearTimeout(timer);
  }, [revision, epoch]);
}
