import { authorizedFetch, useMock, ApiError } from "../transport";
import type { AssetDTO } from "../library-types";
export async function uploadImage(id: string, file: File, signal?: AbortSignal): Promise<AssetDTO> {
  if (file.size > 5 * 1024 * 1024)
    throw new ApiError(413, { status: 413, title: "文件过大", detail: "图片不能超过 5 MiB" });
  if (!["image/png", "image/jpeg"].includes(file.type))
    throw new ApiError(415, { status: 415, title: "格式错误", detail: "仅支持 PNG 与 JPEG" });
  if (useMock) return (await import("../mock/media")).storeImage(id, file);
  const body = new FormData();
  body.append("file", file);
  return (
    await authorizedFetch("/documents/" + encodeURIComponent(id) + "/images", {
      method: "POST",
      body,
      signal,
    })
  ).json();
}
export const managedImage = /^\/api\/images\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
export async function readImage(url: string, signal?: AbortSignal): Promise<Blob> {
  if (!managedImage.test(url)) throw Error("非受管图片");
  if (useMock) return (await import("../mock/media")).readImage(url);
  return (await authorizedFetch(url.slice(4), { signal })).blob();
}
