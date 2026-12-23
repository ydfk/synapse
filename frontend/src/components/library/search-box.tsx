import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
export function SearchBox() {
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    { pathname } = useLocation();
  const [q, setQ] = useState(params.get("q") ?? "");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !e.isComposing) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    setQ(params.get("q") ?? "");
  }, [params, pathname]);
  function search(value: string) {
    const next = pathname === "/search" ? new URLSearchParams(params) : new URLSearchParams();
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    next.delete("page");
    navigate("/search?" + next, { replace: pathname === "/search" });
  }
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), [pathname, params]);
  return (
    <form
      className="relative mr-auto w-full max-w-lg"
      onSubmit={(e) => {
        e.preventDefault();
        window.clearTimeout(timer.current);
        search(q);
      }}
    >
      <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
      <Input
        type="search"
        ref={input}
        aria-label="全局搜索"
        placeholder="搜索知识库…"
        className="pl-9"
        value={q}
        onChange={(e) => {
          const value = e.target.value;
          setQ(value);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => search(value), 250);
        }}
      />
      <kbd aria-hidden="true">⌘ K</kbd>
    </form>
  );
}
