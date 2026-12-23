import { useContext, useState, useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useWorkspace } from "@/store/workspace-store";
import { useLibrary } from "@/store/library-store";
import { getRelations } from "@/lib/api/methods/library";
import type { Relations, DocRef } from "@/lib/api/library-types";
import { RelationContext, folderPath } from "@/components/markdown/wiki-link";
export function RelationProvider({ children }: { children: ReactNode }) {
  const { baseline: doc, drawerTab } = useWorkspace();
  const revision = useLibrary((s) => s.revision);
  const [value, setValue] = useState<Relations>(),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const open = drawerTab === "relations";
  useEffect(() => {
    if (!doc) return;
    let valid = true;
    setValue(undefined);
    setError(false);
    getRelations(doc.id)
      .send()
      .then((v) => {
        if (valid) setValue(v);
      })
      .catch(() => {
        if (valid) setError(true);
      });
    return () => {
      valid = false;
    };
  }, [doc?.id, doc?.version, revision, retry, open]);
  return (
    <RelationContext.Provider value={value}>
      {error && <button onClick={() => setRetry(retry + 1)}>关联加载失败，重试</button>}
      {children}
    </RelationContext.Provider>
  );
}
export function RelationsPanel() {
  const r = useContext(RelationContext);
  const folders = useLibrary((s) => s.folders);
  if (!r) return <p>正在读取关联…</p>;
  function refs(items: DocRef[]) {
    return items.length ? (
      items.map((d) => (
        <Link
          className="block break-all underline"
          key={d.id}
          to={"/documents/" + d.id}
          onClick={() => useWorkspace.setState({ drawerTab: "closed" })}
        >
          {folderPath(folders, d.folderId)}
          {d.title}
        </Link>
      ))
    ) : (
      <p className="text-muted-foreground">暂无</p>
    );
  }
  return (
    <div className="grid gap-3 text-sm">
      <h3>来源</h3>
      {refs(r.parent ? [r.parent] : [])}
      <h3>子文档</h3>
      {refs(r.children)}
      <h3>出链</h3>
      {!r.outgoing.length && <p>暂无</p>}
      {r.outgoing.map((link) => (
        <div key={link.kind + link.key}>
          {link.status === "missing" ? (
            link.kind === "id" ? (
              "目标已删除"
            ) : (
              link.label + " · 尚未创建"
            )
          ) : (
            <>
              {link.status === "ambiguous" && "存在同名文档"}
              {refs(link.candidates)}
            </>
          )}
        </div>
      ))}
      <h3>反链</h3>
      {refs(r.backlinks)}
    </div>
  );
}
