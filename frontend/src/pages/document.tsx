import { useLibrary } from "@/store/library-store";
import { folderPath } from "@/components/library/folder-dialog";
import { FolderOpen, Tags } from "lucide-react";
import { RelationProvider } from "@/components/library/relations-panel";
import { ReviewHistory } from "@/components/review/review-history";
import { useStudySelection } from "@/hooks/use-study-selection";
import { StudyDrawer } from "@/components/layout/study-drawer";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { ConflictDialog } from "@/components/markdown/conflict-dialog";
import { useAutosave } from "@/hooks/use-autosave";
import { DocumentToolbar } from "@/components/library/document-toolbar";
import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { DocumentCanvas } from "@/components/markdown/document-canvas";
import { useWorkspace } from "@/store/workspace-store";
export default function DocumentPage() {
  const folders = useLibrary((s) => s.folders);
  useStudySelection();
  useAutosave();
  useUnsavedGuard();
  const { documentId = "" } = useParams();
  const { open, baseline: doc, error, activeId } = useWorkspace();
  useEffect(() => {
    void open(documentId);
  }, [open, documentId]);
  if (error && activeId === documentId)
    return <button onClick={() => void open(documentId)}>{error}，重试</button>;
  if (!doc || doc.id !== documentId)
    return (
      <p role="status" className="p-8">
        正在读取…
      </p>
    );
  return (
    <RelationProvider key={doc.id}>
      <div className="workspace-body flex min-w-0 gap-4">
        <section className="document-space min-w-0 flex-1">
          <DocumentToolbar key={doc.id} doc={doc} />
          <div className="reading-sheet">
            <header className="note-heading">
              <div className="note-path">
                <FolderOpen size={15} />
                {folderPath(folders, doc.folderId)}
              </div>
              <h1 className="text-3xl font-semibold tracking-tight break-all">{doc.title}</h1>
              <div className="note-meta">
                {doc.tags.length > 0 && <Tags size={15} />}
                {doc.tags.map((tag) => (
                  <span key={tag.id} className="rounded-md bg-muted px-2 py-1">
                    {tag.name}
                  </span>
                ))}
                <ReviewHistory key={doc.id} doc={doc} />
              </div>
            </header>
            <div data-study-canvas>
              <DocumentCanvas key={doc.id} />
            </div>
          </div>
          <ConflictDialog />
        </section>
        <StudyDrawer key={doc.id} />
      </div>
    </RelationProvider>
  );
}
