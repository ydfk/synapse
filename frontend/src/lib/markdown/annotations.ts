import type { Root, Text, Emphasis, Blockquote } from "mdast";
import { visit, SKIP } from "unist-util-visit";
import { toString } from "mdast-util-to-string";
import { parseMarkdown } from "./parse";
export const kinds = ["重点", "易错点", "面试高频", "待深入"] as const;
export type Kind = (typeof kinds)[number];
export type Point = {
  id: string;
  kind: Kind;
  text: string;
  startLine: number;
  endLine: number;
  offset: number;
};
function callout(block: Blockquote): Point | undefined {
  const first = block.children[0];
  if (first?.type !== "paragraph" || !block.position) return;
  const label = first.children[0];
  if (label?.type !== "text") return;
  const match = /^\[!(重点|易错点|面试高频|待深入)\][ \t]*(?:\n|$)/.exec(label.value);
  if (!match || (!match[0].endsWith("\n") && first.children.length > 1)) return;
  const text = block.children
    .map((c) => toString(c))
    .join("\n")
    .slice(match[0].length)
    .trim();
  if (!text) return;
  const kind = match[1] as Kind;
  const { start, end } = block.position,
    offset = start.offset ?? 0,
    id = "point-" + offset;
  label.value = label.value.slice(match[0].length);
  block.data = { hName: "aside", hProperties: { id, "data-kind": kind } };
  return { kind, id, text, offset, startLine: start.line, endLine: end.line };
}
export function annotate(tree: Root, source: string) {
  const points: Point[] = [];
  const blocks = new Set<Blockquote>();
  visit(tree, (node) => {
    if (node.type === "blockquote") {
      const point = callout(node);
      if (point) {
        points.push(point);
        blocks.add(node);
        return SKIP;
      }
    }
  });
  visit(tree, (node, index, parent) => {
    if (["link", "linkReference", "image", "code", "inlineCode", "html"].includes(node.type))
      return SKIP;
    if (node.type !== "text" || index === undefined || !parent || !node.position) return;
    const start = node.position.start.offset ?? 0;
    const raw = source.slice(start, node.position.end.offset);
    const children: (Text | Emphasis)[] = [];
    let last = 0;
    for (const match of raw.matchAll(/==([^=\n](?:[^\n]*?[^=\n])?)==/g)) {
      const at = match.index ?? 0,
        value = match[1];
      if (
        value.trim() !== value ||
        !value ||
        (/\\+$/.exec(raw.slice(0, at))?.[0].length ?? 0) % 2 === 1
      )
        continue;
      const rendered = node.value.indexOf(match[0], last);
      if (rendered < 0) continue;
      const offset = start + at,
        id = "point-" + offset;
      if (rendered > last) children.push({ type: "text", value: node.value.slice(last, rendered) });
      children.push({
        type: "emphasis",
        data: { hName: "mark", hProperties: { id } },
        children: [{ type: "text", value }],
      });
      last = rendered + match[0].length;
      const line = node.position.start.line + raw.slice(0, at).split("\n").length - 1;
      if (
        ![...blocks].some(
          (b) => (b.position?.start.offset ?? 0) <= offset && (b.position?.end.offset ?? 0) > offset
        )
      ) {
        points.push({ id, kind: "重点", text: value, offset, startLine: line, endLine: line });
      }
    }
    if (!children.length) return;
    if (last < node.value.length) children.push({ type: "text", value: node.value.slice(last) });
    parent.children.splice(index, 1, ...children);
    return [SKIP, index + children.length];
  });
  return points.sort((a, b) => a.offset - b.offset);
}
export function extractPoints(source: string) {
  return annotate(parseMarkdown(source), source);
}
export function remarkAnnotations() {
  return (tree: Root, file: { value: unknown }) => {
    annotate(tree, String(file.value));
  };
}
