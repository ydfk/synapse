import { useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { flush, unsaved } from "./use-autosave";
export function useUnsavedGuard() {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname !== nextLocation.pathname && unsaved()
  );
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    let active = true;
    void flush().then((ok) => {
      if (!active) return;
      if (ok || window.confirm("未能保存，放弃本地修改并离开？")) blocker.proceed();
      else blocker.reset();
    });
    return () => {
      active = false;
    };
  }, [blocker]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (unsaved()) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
}
