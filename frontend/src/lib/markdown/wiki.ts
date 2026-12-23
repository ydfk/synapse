import type { Root, Text, Emphasis } from "mdast";
import { visit, SKIP } from "unist-util-visit";
import { parseMarkdown } from "./parse";
import type { Outgoing } from "../api/library-types";
export type Wiki = Pick<Outgoing, "kind" | "key" | "label"> & { start: number; end: number };
function transform(tree: Root, source: string, render: boolean) {
  const links = new Map<string, Wiki>();
  visit(tree, (node, index, parent) => {
    if (
      [
        "link",
        "linkReference",
        "image",
        "imageReference",
        "inlineCode",
        "code",
        "html",
        "table",
      ].includes(node.type)
    )
      return SKIP;
    if (node.type !== "text" || index === undefined || !parent || !node.position) return;
    const offset = node.position.start.offset ?? 0;
    const raw = source.slice(offset, node.position.end.offset);
    const replacement: (Text | Emphasis)[] = [];
    // 在切分双链的同时保留源码位置，供下一步高亮定位使用。
    let rawStart = 0;
    let point = node.position.start;
    function advance(to: number) {
      const parts = raw.slice(rawStart, to).split("\n");
      point = {
        offset: offset + to,
        line: point.line + parts.length - 1,
        column:
          parts.length === 1 ? point.column + to - rawStart : 1 + parts[parts.length - 1].length,
      };
      rawStart = to;
      return point;
    }
    function fragment(value: string, to: number): Text {
      return { type: "text", value, position: { start: point, end: advance(to) } };
    }
    let last = 0,
      search = 0;
    for (const match of raw.matchAll(/\[\[([^[\]\r\n]+)\]\]/g)) {
      const pos = match.index ?? 0;
      const at = node.value.indexOf(match[0], search);
      if (at < 0) continue;
      search = at + match[0].length;
      if ((/\\+$/.exec(raw.slice(0, pos))?.[0].length ?? 0) % 2) continue;
      const label = match[1].trim();
      if (!label || Array.from(label).length > 160 || /\p{Cc}/u.test(label)) continue;
      const kind = /^id:/i.test(label) ? "id" : "title";
      const key = (kind === "id" ? label.slice(3) : label).toLowerCase();
      if (kind === "id" && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key)) continue;
      const link: Wiki = {
        kind,
        key,
        label,
        start: offset + pos,
        end: offset + pos + match[0].length,
      };
      if (!links.has(kind + ":" + key)) links.set(kind + ":" + key, link);
      if (!render) continue;
      if (at > last) replacement.push(fragment(node.value.slice(last, at), pos));
      replacement.push({
        type: "emphasis",
        data: { hName: "span", hProperties: { "data-wiki": JSON.stringify(link) } },
        children: [{ type: "text", value: label }],
      });
      advance(pos + match[0].length);
      last = search;
    }
    if (!replacement.length) return;
    if (last < node.value.length) replacement.push(fragment(node.value.slice(last), raw.length));
    parent.children.splice(index, 1, ...replacement);
    return [SKIP, index + replacement.length];
  });
  return [...links.values()];
}
export const parseWiki = (source: string) => transform(parseMarkdown(source), source, false);
export function remarkWiki() {
  return (tree: Root, file: { value: unknown }) => {
    transform(tree, String(file.value), true);
  };
}
