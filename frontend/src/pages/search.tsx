import { GlassSurface } from "@/components/layout/glass-surface";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLibrary } from "@/store/library-store";
import { folderPath } from "@/components/library/folder-dialog";
import { listDocuments, type Filters } from "@/lib/api/methods/library";
import type { Page, SearchHit } from "@/lib/api/library-types";
export function Results({ recent = false }: { recent?: boolean }) {
  const [params, setParams] = useSearchParams();
  const { revision, folders, tags } = useLibrary();
  const [response, setResponse] = useState<Page<SearchHit>>();
  const [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    const filters: Filters = recent
      ? { pageSize: 8 }
      : Object.fromEntries(
          [...params].filter(([k]) =>
            ["q", "page", "folderId", "mastery", "tagIds", "pageSize"].includes(k)
          )
        );
    setError("");
    setResponse(undefined);
    listDocuments(filters)
      .send()
      .then((result) => {
        if (active) setResponse(result);
      })
      .catch(() => {
        if (active) setError("检索失败，请重试");
      });
    return () => {
      active = false;
    };
  }, [params, recent, revision, retry]);
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (key !== "page") next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }
  const selected = params.get("tagIds")?.split(",") ?? [];
  return (
    <>
      {!recent && (
        <div className="filter-strip mb-5 flex flex-wrap items-center gap-2">
          <GlassSurface variant="filters" />
          <select
            className="max-w-full rounded-lg border bg-background p-2 text-sm"
            aria-label="目录筛选"
            value={params.get("folderId") ?? ""}
            onChange={(e) => change("folderId", e.target.value)}
          >
            <option value="">所有目录</option>
            <option value="root">根目录</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {folderPath(folders, f.id)}
              </option>
            ))}
          </select>
          <select
            className="rounded-lg border bg-background p-2 text-sm"
            aria-label="掌握程度"
            value={params.get("mastery") ?? ""}
            onChange={(e) => change("mastery", e.target.value)}
          >
            <option value="">全部状态</option>
            <option value="unlearned">未学习</option>
            <option value="fuzzy">模糊</option>
            <option value="mastered">已掌握</option>
          </select>
          {tags.map((t) => {
            const on = selected.includes(t.id);
            return (
              <Button
                key={t.id}
                size="sm"
                aria-pressed={on}
                variant={on ? "default" : "outline"}
                onClick={() =>
                  change(
                    "tagIds",
                    (on ? selected.filter((id) => id !== t.id) : [...selected, t.id]).join(",")
                  )
                }
              >
                {t.name}
              </Button>
            );
          })}
        </div>
      )}
      {error ? (
        <Button variant="outline" onClick={() => setRetry(retry + 1)}>
          {error}
        </Button>
      ) : !response ? (
        <p role="status">正在加载…</p>
      ) : !response.total ? (
        <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">
          {recent ? "还没有学习记录" : "没有匹配的文档"}
        </div>
      ) : (
        <>
          <ul className="result-list">
            {response.items.map((d) => (
              <li key={d.id}>
                <Link
                  className="flex items-center gap-4 rounded-xl p-4 hover:bg-muted/60"
                  to={"/documents/" + d.id}
                >
                  <FileText
                    data-subject={d.tags[0]?.name}
                    className="size-5 shrink-0 text-muted-foreground"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-medium">{d.title}</h2>
                    <p className="truncate text-xs text-muted-foreground">
                      {folderPath(folders, d.folderId)} ·{" "}
                      {new Date(d.updatedAt).toLocaleDateString("zh-CN")}{" "}
                      {d.tags.map((t) => "#" + t.name).join(" ")}
                    </p>
                    {d.snippet && (
                      <p className="mt-2 line-clamp-2 break-all text-sm">{d.snippet}</p>
                    )}
                  </div>
                  <ChevronRight size={16} />
                </Link>
              </li>
            ))}
          </ul>
          {!recent && (
            <div className="mt-4 flex items-center gap-3 text-sm">
              <Button
                disabled={response.page <= 1}
                onClick={() => change("page", String(response.page - 1))}
              >
                上一页
              </Button>
              第 {response.page} 页，共 {response.total} 篇
              <Button
                disabled={response.page * response.pageSize >= response.total}
                onClick={() => change("page", String(response.page + 1))}
              >
                下一页
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
export default function SearchPage() {
  return (
    <section className="workspace-body search-space">
      <h1 className="mb-6 text-2xl font-semibold">检索知识库</h1>
      <div className="search-results">
        <GlassSurface variant="collection" />
        <Results />
      </div>
    </section>
  );
}
