import { defineMock, type MockServerRequest } from "@alova/mock";
import type { Settings, SettingsWrite, Turn } from "../assistant-types";
import { documents, failure, protectedMock } from "./library";
export const settings: Settings = {
  version: 0,
  baseUrl: "",
  modelName: "",
  hasApiKey: false,
  encryptionReady: true,
  allowedBaseUrls: ["https://api.openai.com/v1", "https://example.org/v1"],
};
export const turns = new Map<string, Turn[]>();
const invalid = () => failure(422, "validation_failed", "输入无效");
const missing = () => failure(404, "not_found", "资源不存在");
function generate(action: string) {
  return protectedMock(({ params, data }: MockServerRequest) => {
    const doc = documents.get(params.id);
    if (!doc) return missing();
    const { documentVersion, title, turnId } = data as {
      documentVersion: number;
      title: string;
      turnId: string;
    };
    if (doc.version !== documentVersion)
      return failure(409, "version_conflict", "版本变化", doc.version);
    if (!settings.hasApiKey) return failure(409, "ai_not_configured", "请先配置模型");
    if (action === "distill")
      return turns.get(params.id)?.some((turn) => turn.turnId === turnId)
        ? { markdown: "## 结论\n整理笔记", documentVersion }
        : missing();
    if (action === "draft")
      return title?.trim() && Array.from(title.trim()).length <= 160
        ? { title: title.trim(), content: "## 概念\n" + title, documentVersion }
        : invalid();
    return {
      documentVersion,
      items: ["基础概念", "常见误区", "扩展练习", "示例分析"]
        .filter((t) => t !== doc.title)
        .slice(0, 3)
        .map((title) => ({ title, reason: "加深理解" })),
    };
  });
}
export default defineMock({
  "[GET]/settings/ai": protectedMock(() => ({ ...settings })),
  "[PUT]/settings/ai": protectedMock(({ data }) => {
    const { version, baseUrl, modelName, apiKey, keyAction } = data as SettingsWrite;
    if (version !== settings.version)
      return failure(409, "version_conflict", "版本变化", settings.version);
    if (
      !settings.allowedBaseUrls.includes(baseUrl) ||
      !modelName.trim() ||
      !["keep", "clear", "replace"].includes(keyAction) ||
      (keyAction === "keep" && (!settings.hasApiKey || baseUrl !== settings.baseUrl)) ||
      (version === 0 && keyAction !== "replace") ||
      (keyAction === "replace" ? !apiKey?.trim() || /[\r\n]/.test(apiKey) : apiKey !== undefined)
    )
      return invalid();
    Object.assign(settings, {
      version: version + 1,
      baseUrl,
      modelName,
      hasApiKey: keyAction !== "clear",
    });
    return { ...settings };
  }),
  "[GET]/documents/{id}/chat": protectedMock(({ params, query }) => {
    if (!documents.has(params.id)) return missing();
    const page = Number(query.page ?? 1),
      pageSize = Number(query.pageSize ?? 20),
      items = turns.get(params.id) ?? [];
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      page,
      pageSize,
      total: items.length,
    };
  }),
  "[POST]/documents/{id}/ai/distill": generate("distill"),
  "[POST]/documents/{id}/ai/recommendations": generate("recommend"),
  "[POST]/documents/{id}/ai/draft": generate("draft"),
});
