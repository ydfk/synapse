import { useEffect, useState } from "react";
import { managedImage, readImage } from "@/lib/api/methods/media";
export function ProtectedImage({ src, alt }: { src?: string; alt?: string }) {
  const [url, setUrl] = useState(""),
    [failed, setFailed] = useState(false),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    setUrl("");
    setFailed(false);
    if (!src || !managedImage.test(src)) return;
    const ctrl = new AbortController();
    let local = "";
    readImage(src, ctrl.signal)
      .then((blob) => {
        if (!ctrl.signal.aborted) {
          local = URL.createObjectURL(blob);
          setUrl(local);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true);
      });
    return () => {
      ctrl.abort();
      if (local) URL.revokeObjectURL(local);
    };
  }, [src, retry]);
  if (failed) return <button onClick={() => setRetry(retry + 1)}>图片加载失败，重试</button>;
  return url ? (
    <img className="max-w-full rounded-lg" alt={alt ?? ""} src={url} />
  ) : (
    <span>{alt || "图片"}</span>
  );
}
