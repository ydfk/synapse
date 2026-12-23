export type ID = string;
export type UTC = string;
export type Day = string;
export type Mastery = "unlearned" | "fuzzy" | "mastered";
export type Stamp = { id: ID; createdAt: UTC; updatedAt: UTC };
export type Page<T> = { items: T[]; page: number; pageSize: number; total: number };
export type FolderInput = { parentId: ID | null; name: string; position: number };
export type FolderDTO = Stamp & FolderInput & { version: number };
export type TagDTO = { id: ID; name: string };
export type ReviewState = {
  mastery: Mastery;
  reviewStep: number;
  reviewVersion: number;
  lastReviewAt: UTC | null;
  nextReviewAt: UTC;
};
export type DocRef = { id: ID; title: string; folderId: ID | null };
export type Summary = Stamp &
  DocRef &
  ReviewState & {
    parentId: ID | null;
    version: number;
    tags: TagDTO[];
  };
export type DocumentDTO = Summary & { content: string };
export type DocWrite = { folderId: ID | null; title: string; content: string; tagNames: string[] };
export type DocCreate = DocWrite & { parentId: ID | null };
export type DocReplace = DocWrite & { version: number };
export type SearchHit = Summary & { snippet: string | null };
export type Tree = { folders: FolderDTO[]; documents: DocRef[] };
export type AssetDTO = {
  id: ID;
  documentId: ID;
  url: string;
  mimeType: "image/png" | "image/jpeg";
  sizeBytes: number;
  width: number;
  height: number;
};
export type Settings = {
  version: number;
  baseUrl: string;
  modelName: string;
  hasApiKey: boolean;
  encryptionReady: boolean;
  allowedBaseUrls: string[];
};
export type SettingsWrite = {
  version: number;
  baseUrl: string;
  modelName: string;
  keyAction: "keep" | "replace" | "clear";
  apiKey?: string;
};
export type Message = {
  id: ID;
  documentId: ID;
  turnId: ID;
  role: "user" | "assistant";
  content: string;
  contextMode: "document" | "selection";
  documentVersion: number;
  modelName: string;
  createdAt: UTC;
};
export type Turn = { turnId: ID; question: Message; answer: Message };
export type VersionInput = { documentVersion: number };
export type Ask = VersionInput & {
  turnId: ID;
  question: string;
  context: { mode: "document" } | { mode: "selection"; text: string };
};
export type Note = { markdown: string; documentVersion: number };
export type Topic = { title: string; reason: string };
export type Topics = { items: Topic[]; documentVersion: number };
export type GeneratedDraft = { title: string; content: string; documentVersion: number };
export type Outgoing = {
  kind: "id" | "title";
  key: string;
  label: string;
  status: "resolved" | "missing" | "ambiguous";
  candidates: DocRef[];
};
export type Relations = {
  parent: DocRef | null;
  children: DocRef[];
  outgoing: Outgoing[];
  backlinks: DocRef[];
};
export type Due = Page<Summary & { overdue: boolean }> & {
  today: Day;
  timezone: string;
  overdueCount: number;
};
export type ReviewInput = { mastery: Mastery; reviewVersion: number };
export type LogEntry = {
  id: ID;
  documentId: ID;
  reviewDay: Day;
  reviewedAt: UTC;
  mastery: Mastery;
  intervalDays: number;
  stepAfter: number;
  nextReviewAt: UTC;
};
