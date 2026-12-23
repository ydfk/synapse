import { useWorkspace } from "@/store/workspace-store";
import { downloadBlob } from "@/components/library/document-toolbar";
import { unsaved } from "@/hooks/use-autosave";
import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSession } from "@/store/session-store";
import { Button } from "@/components/ui/button";
export function SessionGuard() {
  const { status, bootstrap } = useSession();
  const location = useLocation();
  useEffect(() => {
    const rescue = useSession.subscribe((s, prev) => {
      if (
        prev.status === "ready" &&
        s.status !== "ready" &&
        unsaved() &&
        confirm("会话即将结束，下载未保存的草稿？")
      )
        downloadBlob(new Blob([useWorkspace.getState().draft]), "本地草稿.md");
    });
    void bootstrap();
    return rescue;
  }, [bootstrap]);
  if (status === "guest")
    return (
      <Navigate
        replace
        to="/auth/login"
        state={{ from: location.pathname + location.search + location.hash }}
      />
    );
  if (status === "error")
    return (
      <div role="alert">
        无法连接服务 <Button onClick={() => void bootstrap()}>重试</Button>
      </div>
    );
  return status === "ready" ? <Outlet /> : <p role="status">正在验证会话…</p>;
}
