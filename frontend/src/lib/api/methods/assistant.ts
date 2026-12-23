import { alovaInstance as api } from "..";
import type {
  Settings,
  SettingsWrite,
  Turn,
  Page,
  Topics,
  Note,
  GeneratedDraft,
} from "../assistant-types";
export const getAISettings = () => api.Get<Settings>("/settings/ai");
export const saveAISettings = (input: SettingsWrite) => api.Put<Settings>("/settings/ai", input);
export const listTurns = (id: string, page = 1, pageSize = 20) =>
  api.Get<Page<Turn>>("/documents/" + id + "/chat", { params: { page, pageSize } });
const path = (id: string) => "/documents/" + id + "/ai/";
export const distill = (id: string, documentVersion: number, turnId: string) =>
  api.Post<Note>(path(id) + "distill", { documentVersion, turnId });
export const recommend = (id: string, documentVersion: number) =>
  api.Post<Topics>(path(id) + "recommendations", { documentVersion });
export const generateDraft = (id: string, documentVersion: number, title: string) =>
  api.Post<GeneratedDraft>(path(id) + "draft", { documentVersion, title });
