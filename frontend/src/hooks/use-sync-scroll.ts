import { useEffect, useRef } from "react";
export function progress(el: HTMLElement) {
  return Math.min(1, Math.max(0, el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)));
}
export function useSyncScroll(enabled: boolean) {
  const editor = useRef<HTMLTextAreaElement>(null),
    viewer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const a = editor.current,
      b = viewer.current;
    if (!enabled || !a || !b) return;
    let source: HTMLElement = a,
      locked: HTMLElement | null = null,
      frame = 0,
      release = 0;
    function sync() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = source === a ? b : a;
        if (!target?.clientHeight || !source.clientHeight) return;
        locked = target;
        target.scrollTop =
          progress(source) * Math.max(0, target.scrollHeight - target.clientHeight);
        cancelAnimationFrame(release);
        release = requestAnimationFrame(() => {
          locked = null;
        });
      });
    }
    function scroll(e: Event) {
      if (e.currentTarget === locked) return;
      source = e.currentTarget as HTMLElement;
      sync();
    }
    function take(e: Event) {
      locked = null;
      source = e.currentTarget as HTMLElement;
    }
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sync);
    const controller = new AbortController();
    for (const el of [a, b]) {
      observer?.observe(el);
      for (const name of ["wheel", "touchstart", "pointerdown", "keydown"])
        el.addEventListener(name, take, { passive: true, signal: controller.signal });
      el.addEventListener("scroll", scroll, { signal: controller.signal });
    }
    if (b.firstElementChild) observer?.observe(b.firstElementChild);
    return () => {
      observer?.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(release);
    };
  }, [enabled]);
  return { editor, viewer };
}
