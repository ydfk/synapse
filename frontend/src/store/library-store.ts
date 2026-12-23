import { create } from "zustand";
import type { Tree, TagDTO } from "@/lib/api/library-types";
import { getTree, listTags } from "@/lib/api/methods/library";
import { useSession } from "./session-store";
type Catalog = Tree & {
  tags: TagDTO[];
  expanded: Set<string>;
  error: string;
  loading: boolean;
  revision: number;
  toggle: (id: string) => void;
  reloadTree: () => Promise<void>;
  reloadTags: () => Promise<void>;
};
let epoch = 0,
  tagEpoch = 0;
const initial = {
  folders: [],
  documents: [],
  tags: [],
  expanded: new Set<string>(),
  error: "",
  loading: false,
  revision: 0,
};
export const useLibrary = create<Catalog>((set, get) => ({
  ...initial,
  toggle(id) {
    const expanded = new Set(get().expanded);
    if (expanded.has(id)) expanded.delete(id);
    else expanded.add(id);
    set({ expanded });
  },
  async reloadTree() {
    const current = ++epoch;
    set({ loading: true, error: "" });
    try {
      const tree = await getTree().send();
      if (epoch !== current) return;
      const valid = new Set(tree.folders.map((f) => f.id));
      set({
        ...tree,
        expanded: new Set([...get().expanded].filter((id) => valid.has(id))),
        revision: get().revision + 1,
      });
    } catch {
      if (epoch === current) set({ error: "无法加载目录" });
    } finally {
      if (epoch === current) set({ loading: false });
    }
  },
  async reloadTags() {
    const current = ++tagEpoch;
    try {
      const { items } = await listTags().send();
      if (current === tagEpoch) set({ tags: items });
    } catch {
      if (current === tagEpoch) set({ error: "无法加载标签" });
    }
  },
}));
useSession.subscribe((s, prev) => {
  if (s.profile?.id !== prev.profile?.id) {
    epoch++;
    tagEpoch++;
    useLibrary.setState(initial);
  }
});
export function refreshCatalog() {
  const l = useLibrary.getState();
  return Promise.all([l.reloadTree(), l.reloadTags()]);
}
