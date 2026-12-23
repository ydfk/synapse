import { alovaInstance as api } from "..";
import type {
  Tree,
  Relations,
  FolderInput,
  FolderDTO,
  TagDTO,
  DocReplace,
  DocCreate,
  Page,
  SearchHit,
  DocumentDTO,
  Mastery,
} from "../library-types";
import { authorizedFetch, useMock } from "../transport";
export type Filters = {
  q?: string;
  page?: number;
  pageSize?: number;
  mastery?: Mastery;
  folderId?: string;
  tagIds?: string;
};
export const getTree = () => api.Get<Tree>("/tree");
export const listTags = () => api.Get<{ items: TagDTO[] }>("/tags");
export const createFolder = (input: FolderInput) => api.Post<FolderDTO>("/folders", input);
export const replaceFolder = (id: string, input: FolderInput & { version: number }) =>
  api.Put<FolderDTO>("/folders/" + id, input);
export const deleteFolder = (id: string, version: number) =>
  api.Delete<void>("/folders/" + id, undefined, { params: { version } });
export const listDocuments = (params: Filters = {}) =>
  api.Get<Page<SearchHit>>("/documents", {
    params: useMock
      ? params
      : Object.fromEntries(
          Object.entries(params)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => [k, encodeURIComponent(String(v))])
        ),
  });
export const getDocument = (id: string) => api.Get<DocumentDTO>("/documents/" + id);
export const createDocument = (input: DocCreate) => api.Post<DocumentDTO>("/documents", input);
export const replaceDocument = (id: string, input: DocReplace) =>
  api.Put<DocumentDTO>("/documents/" + id, input);
export const deleteDocument = (id: string, version: number) =>
  api.Delete<void>("/documents/" + id, undefined, { params: { version } });
export async function exportDocument(id: string, format: "md" | "zip" = "md") {
  if (useMock) return (await import("../mock/library")).mockExport(id, format);
  return (
    await authorizedFetch("/documents/" + encodeURIComponent(id) + "/export?format=" + format)
  ).blob();
}

export const getRelations = (id: string) => api.Get<Relations>("/documents/" + id + "/relations");
