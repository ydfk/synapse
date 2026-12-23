import { useEffect } from "react";
export function useDocumentShortcuts(toggle: () => void, save?: () => void) {
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.isComposing ||
        e.repeat ||
        !(e.metaKey || e.ctrlKey) ||
        document.querySelector('[role="dialog"]')
      )
        return;
      const key = e.key.toLowerCase();
      if (key === "e") {
        e.preventDefault();
        toggle();
      }
      if (key === "s" && save) {
        e.preventDefault();
        save();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [toggle, save]);
}
