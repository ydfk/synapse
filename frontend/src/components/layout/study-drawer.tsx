import { GlassSurface } from "@/components/layout/glass-surface";
import { RelationsPanel } from "@/components/library/relations-panel";
import { useEffect, useState } from "react";
import { ChatPanel } from "@/components/assistant/chat-panel";
import { HighlightsPanel } from "@/components/markdown/highlights-panel";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useWorkspace } from "@/store/workspace-store";
import { Button } from "@/components/ui/button";
export function StudyDrawer() {
  const tab = useWorkspace((s) => s.drawerTab);
  const [wide, setWide] = useState(() => window.matchMedia("(min-width:1280px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(min-width:1280px)");
    const resize = () => setWide(query.matches);
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  function close() {
    useWorkspace.setState({ drawerTab: "closed" });
  }
  useEffect(() => {
    if (tab === "closed") return;
    const trigger = document.activeElement;
    const escape = (e: KeyboardEvent) => {
      if (wide && e.key === "Escape" && !document.querySelector('[role="dialog"]')) close();
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, [tab, wide]);
  if (tab === "closed") return null;
  const title = tab === "relations" ? "关联文档" : tab === "chat" ? "AI 伴学" : "本文重点速览";
  const panel =
    tab === "relations" ? (
      <RelationsPanel />
    ) : tab === "chat" ? (
      <ChatPanel />
    ) : (
      <HighlightsPanel close={close} />
    );
  if (wide)
    return (
      <aside
        aria-label={title}
        className="sticky isolate top-4 h-[calc(100dvh-2rem)] w-[360px] shrink-0 overflow-auto rounded-[22px] p-5"
      >
        <GlassSurface variant="drawer" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">{title}</h2>
          <Button variant="ghost" onClick={close}>
            关闭
          </Button>
        </div>
        {panel}
      </aside>
    );
  return (
    <Sheet
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <SheetContent className="w-[min(360px,100vw)] isolate overflow-auto p-5">
        <GlassSurface variant="drawer" />
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription className="sr-only">学习辅助工具</SheetDescription>
        {panel}
      </SheetContent>
    </Sheet>
  );
}
