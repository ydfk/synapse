import { FolderDialog } from "./folder-dialog";
import { useEffect, useMemo } from "react";
import { Link, NavLink, useMatch } from "react-router-dom";
import { ChevronRight, FileText, Folder, FolderOpen } from "lucide-react";
import { useLibrary } from "@/store/library-store";
function group<T>(items: T[], key: (item: T) => string | null) {
  const result = new Map<string | null, T[]>();
  for (const item of items) {
    const id = key(item);
    const list = result.get(id) ?? [];
    list.push(item);
    result.set(id, list);
  }
  return result;
}
export function FolderTree() {
  const { tags, folders, documents, expanded, toggle, error, loading, reloadTree, reloadTags } =
    useLibrary();
  const active = useMatch("/documents/:id")?.params.id;
  const children = useMemo(() => group(folders, (f) => f.parentId), [folders]);
  const notes = useMemo(() => group(documents, (d) => d.folderId), [documents]);
  useEffect(() => {
    let id = documents.find((d) => d.id === active)?.folderId;
    while (id) {
      if (!useLibrary.getState().expanded.has(id)) toggle(id);
      id = folders.find((f) => f.id === id)?.parentId;
    }
  }, [folders, documents, active, toggle]);
  function branch(parent: string | null): React.ReactNode {
    return (
      <ul className={parent ? "ml-2 border-l pl-1.5" : ""}>
        {children.get(parent)?.map((f) => (
          <li key={f.id}>
            <div className="flex items-center rounded-lg hover:bg-accent">
              <button
                className="flex min-w-0 flex-1 items-center gap-2 py-2 text-sm"
                aria-expanded={expanded.has(f.id)}
                onClick={() => toggle(f.id)}
              >
                <ChevronRight size={14} className={expanded.has(f.id) ? "rotate-90" : ""} />
                {expanded.has(f.id) ? <FolderOpen size={17} /> : <Folder size={17} />}
                <span className="truncate">{f.name}</span>
              </button>
              <FolderDialog folder={f} />
            </div>
            {expanded.has(f.id) && branch(f.id)}
          </li>
        ))}
        {notes.get(parent)?.map((d) => (
          <li key={d.id}>
            <NavLink
              className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-accent aria-[current=page]:bg-accent"
              title={d.title}
              to={"/documents/" + d.id}
            >
              <FileText size={15} />
              <span className="truncate">{d.title}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <nav className="library-tree" aria-label="知识库">
      <div className="mt-4 mb-2 flex items-center justify-between px-2 text-xs text-muted-foreground">
        知识库
        <FolderDialog />
      </div>
      {error ? (
        <button
          onClick={() => {
            void reloadTree();
            void reloadTags();
          }}
        >
          {error}，重试
        </button>
      ) : loading ? (
        "正在加载…"
      ) : (
        branch(null)
      )}
      {tags.length > 0 && (
        <div className="library-tags">
          <h3>标签</h3>
          <div className="flex flex-wrap gap-1.5">
            {tags.slice(0, 10).map((t) => (
              <Link key={t.id} to={"/search?tagIds=" + t.id}>
                # {t.name}
              </Link>
            ))}
            {tags.length > 10 && <Link to="/search">全部标签</Link>}
          </div>
        </div>
      )}
    </nav>
  );
}
