import { parseWiki } from "../../markdown/wiki";
import { defineMock, type MockServerRequest } from "@alova/mock";
import type {
  FolderDTO,
  DocumentDTO,
  TagDTO,
  DocReplace,
  DocCreate,
  FolderInput,
} from "../library-types";
import { ApiError, getAccessToken } from "../transport";
export const folders = new Map<string, FolderDTO>();
export const documents = new Map<string, DocumentDTO>();
const tags = () =>
  Array.from(
    new Map([...documents.values()].flatMap((d) => d.tags.map((t) => [t.id, t] as const))).values()
  );
export const result = (status: number, body?: unknown) => ({ status, statusText: "mock", body });
export const failure = (status: number, code: string, detail: string, currentVersion?: number) =>
  result(status, { status, title: "请求失败", code, detail, currentVersion });
const invalid = () => failure(422, "validation_failed", "输入无效");
const missing = () => failure(404, "not_found", "资源不存在");
const conflict = (v: number) => failure(409, "version_conflict", "版本变化", v);
export const protectedMock = (fn: (r: MockServerRequest) => unknown) => (r: MockServerRequest) =>
  r.headers.Authorization ? fn(r) : failure(401, "unauthorized", "请登录");
function saveFolder({ params, data }: MockServerRequest) {
  const old = folders.get(params.id);
  if (params.id && !old) return missing();
  const { parentId, name, position, version } = data as FolderInput & { version?: number };
  if (
    !name?.trim() ||
    name.trim().length > 80 ||
    parentId === undefined ||
    position < 0 ||
    position > 1000000
  )
    return invalid();
  if (old && old.version !== version) return conflict(old.version);
  if (parentId && !folders.has(parentId)) return missing();
  const id = old?.id ?? crypto.randomUUID();
  let depth = 1;
  for (let p = parentId; p; p = folders.get(p)?.parentId ?? null) {
    if (p === id) return failure(422, "folder_cycle", "目录循环");
    depth++;
  }
  const items = [...folders.values()];
  function height(key: string): number {
    return 1 + Math.max(0, ...items.filter((f) => f.parentId === key).map((f) => height(f.id)));
  }
  if (depth + height(id) > 33) return failure(422, "folder_depth", "目录超过 32 层");
  if (
    items.some(
      (f) =>
        f.id !== id && f.parentId === parentId && f.name.toLowerCase() === name.trim().toLowerCase()
    )
  )
    return failure(409, "name_conflict", "目录重名");
  const now = new Date().toISOString();
  const f = {
    id,
    parentId,
    name: name.trim(),
    position,
    version: (old?.version ?? 0) + 1,
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
  };
  folders.set(id, f);
  return result(old ? 200 : 201, f);
}
function saveDoc({ params, data }: MockServerRequest) {
  const old = documents.get(params.id);
  if (params.id && !old) return missing();
  const { title, content, folderId, tagNames } = data as DocCreate;
  const parentId = old ? old.parentId : data.parentId;
  if (
    !title?.trim() ||
    title.length > 160 ||
    typeof content !== "string" ||
    !Array.isArray(tagNames) ||
    tagNames.length > 20 ||
    tagNames.some((n) => !n.trim() || n.length > 32) ||
    folderId === undefined ||
    parentId === undefined
  )
    return invalid();
  if (new TextEncoder().encode(content).length > 524288)
    return failure(413, "too_large", "正文超限");
  if (old && old.version !== (data as DocReplace).version) return conflict(old.version);
  if ((parentId && !documents.has(parentId)) || (folderId && !folders.has(folderId)))
    return missing();
  const byName = new Map(tags().map((t) => [t.name.toLowerCase(), t]));
  const selected = new Map<string, TagDTO>();
  for (const raw of tagNames) {
    const name = raw.trim(),
      key = name.toLowerCase();
    if (!selected.has(key)) selected.set(key, byName.get(key) ?? { id: crypto.randomUUID(), name });
  }
  const now = new Date().toISOString();
  const doc: DocumentDTO = {
    id: crypto.randomUUID(),
    createdAt: now,
    mastery: "unlearned",
    reviewStep: 0,
    reviewVersion: 1,
    lastReviewAt: null,
    nextReviewAt: now,
    ...old,
    title: title.trim(),
    content: content.replace(/\r\n?/g, "\n"),
    tags: [...selected.values()],
    folderId,
    parentId,
    updatedAt: now,
    version: (old?.version ?? 0) + 1,
  };
  documents.set(doc.id, doc);
  return result(old ? 200 : 201, doc);
}
function list({ query }: MockServerRequest) {
  const { folderId, tagIds, mastery } = query,
    q = String(query.q ?? "")
      .trim()
      .toLowerCase();
  const page = Number(query.page ?? 1),
    pageSize = Number(query.pageSize ?? 20);
  if (page < 1 || pageSize > 100 || pageSize < 1) return invalid();
  const matches = (d: DocumentDTO) => d.title.toLowerCase().includes(q);
  const found = [...documents.values()]
    .filter(
      (d) =>
        (!folderId || folderId === (d.folderId ?? "root")) &&
        (!mastery || mastery === d.mastery) &&
        (!tagIds ||
          String(tagIds)
            .split(",")
            .every((id) => d.tags.some((t) => t.id === id))) &&
        (matches(d) || d.content.toLowerCase().includes(q))
    )
    .sort(
      (a, b) =>
        Number(matches(b)) - Number(matches(a)) ||
        b.updatedAt.localeCompare(a.updatedAt) ||
        a.id.localeCompare(b.id)
    );
  return {
    page,
    pageSize,
    total: found.length,
    items: found.slice((page - 1) * pageSize, page * pageSize).map(({ content, ...summary }) => {
      const at = content.toLowerCase().indexOf(q);
      return {
        ...summary,
        snippet: q ? content.slice(Math.max(0, at - 48), at < 0 ? 96 : at + q.length + 48) : null,
      };
    }),
  };
}
export async function mockExport(id: string, format: "md" | "zip" = "md") {
  const doc = documents.get(id);
  if (!getAccessToken() || !doc)
    throw new ApiError(doc ? 401 : 404, {
      status: doc ? 401 : 404,
      title: "失败",
      detail: "无法导出",
    });
  if (format === "zip") {
    const [{ zipSync, strToU8 }, { images }, { parseMarkdown }, { visit }] = await Promise.all([
      import("fflate"),
      import("./media"),
      import("@/lib/markdown/parse"),
      import("unist-util-visit"),
    ]);
    const files: Record<string, Uint8Array> = {};
    const paths = new Map<string, string>();
    for (const [url, { asset, file }] of images) {
      if (asset.documentId !== id) continue;
      const path = "assets/" + asset.id + (asset.mimeType === "image/png" ? ".png" : ".jpg");
      paths.set(url, path);
      files[path] = new Uint8Array(await new Response(file).arrayBuffer());
    }
    const source = doc.content;
    let content = "",
      cursor = 0;
    visit(parseMarkdown(source), "image", (node) => {
      if (!node.position || !node.url.startsWith("/api/images/")) return;
      const path = paths.get(node.url);
      if (!path)
        throw new ApiError(409, {
          status: 409,
          title: "无法导出",
          code: "asset_missing",
          detail: "附件缺失",
        });
      const start = source.indexOf(node.url, node.position.start.offset);
      if (start < cursor || start >= (node.position.end.offset ?? 0)) return;
      content += source.slice(cursor, start) + path;
      cursor = start + node.url.length;
    });
    files["document.md"] = new Uint8Array(strToU8(content + source.slice(cursor)));
    return new Blob([new Uint8Array(zipSync(files))], { type: "application/zip" });
  }
  return new Blob([doc.content], { type: "text/markdown" });
}
function relations(id: string) {
  const doc = documents.get(id);
  if (!doc) return missing();
  const refs = [...documents.values()].map(({ id, title, folderId }) => ({ id, title, folderId }));
  function path(id: string | null): string {
    const f = id && folders.get(id);
    return f ? path(f.parentId) + f.name + "/" : "";
  }
  refs.sort((a, b) => {
    const x = path(a.folderId) + a.title,
      y = path(b.folderId) + b.title;
    return x === y ? a.id.localeCompare(b.id) : x < y ? -1 : 1;
  });
  const links = (content: string) =>
    parseWiki(content).map(({ kind, key, label }) => {
      const candidates = refs.filter((d) => (kind === "id" ? d.id : d.title.toLowerCase()) === key);
      return {
        kind,
        key,
        label,
        candidates,
        status: candidates.length > 1 ? "ambiguous" : candidates.length ? "resolved" : "missing",
      };
    });
  return {
    parent: refs.find((d) => d.id === doc.parentId) ?? null,
    children: refs.filter((d) => documents.get(d.id)?.parentId === id),
    outgoing: links(doc.content),
    backlinks: refs.filter(
      (d) =>
        d.id !== id &&
        links(documents.get(d.id)?.content ?? "").some(
          (l) => l.status === "resolved" && l.candidates[0].id === id
        )
    ),
  };
}
export default defineMock({
  "[GET]/documents/{id}/relations": protectedMock(({ params }) => relations(params.id)),
  "[GET]/tree": protectedMock(() => ({
    folders: [...folders.values()].sort(
      (a, b) => a.position - b.position || a.name.localeCompare(b.name)
    ),
    documents: [...documents.values()].map(({ id, title, folderId }) => ({ id, title, folderId })),
  })),
  "[POST]/folders": protectedMock(saveFolder),
  "[PUT]/folders/{id}": protectedMock(saveFolder),
  "[DELETE]/folders/{id}": protectedMock(({ params, query }) => {
    const f = folders.get(params.id);
    if (!f) return missing();
    if (f.version !== Number(query.version)) return conflict(f.version);
    if (
      [...folders.values()].some((x) => x.parentId === f.id) ||
      [...documents.values()].some((d) => d.folderId === f.id)
    )
      return failure(409, "folder_not_empty", "目录非空");
    folders.delete(f.id);
    return result(204);
  }),
  "[GET]/tags": protectedMock(() => ({ items: tags() })),
  "[GET]/documents": protectedMock(list),
  "[GET]/documents/{id}": protectedMock(({ params }) => documents.get(params.id) ?? missing()),
  "[POST]/documents": protectedMock(saveDoc),
  "[PUT]/documents/{id}": protectedMock(saveDoc),
  "[DELETE]/documents/{id}": protectedMock(({ params, query }) => {
    const doc = documents.get(params.id);
    if (!doc) return missing();
    if (doc.version !== Number(query.version)) return conflict(doc.version);
    documents.delete(doc.id);
    for (const d of documents.values())
      if (d.parentId === doc.id) {
        d.parentId = null;
        d.version++;
      }
    return result(204);
  }),
});
