import { documents } from "./library";
import { ApiError, getAccessToken } from "../transport";
import type { AssetDTO } from "../library-types";
export const images = new Map<string, { file: File; asset: AssetDTO }>();
function check(docId?: string) {
  if (!getAccessToken())
    throw new ApiError(401, { status: 401, title: "未授权", detail: "请登录" });
  if (!docId || !documents.has(docId))
    throw new ApiError(404, { status: 404, title: "不存在", detail: "未找到文档或图片" });
}
export async function storeImage(documentId: string, file: File) {
  check(documentId);
  const id = crypto.randomUUID();
  let width = 1,
    height = 1;
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      width = bitmap.width;
      height = bitmap.height;
      bitmap.close();
      if (width * height > 16000000) throw Error();
    } catch {
      throw new ApiError(422, { status: 422, title: "无效图片", detail: "图片损坏或过大" });
    }
  }
  const asset: AssetDTO = {
    id,
    documentId,
    url: "/api/images/" + id,
    mimeType: file.type as AssetDTO["mimeType"],
    width,
    height,
    sizeBytes: file.size,
  };
  images.set(asset.url, { file, asset });
  return asset;
}
export function readImage(url: string) {
  const row = images.get(url);
  check(row?.asset.documentId);
  if (!row) throw Error("图片不存在");
  return row.file;
}
