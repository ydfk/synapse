import { unified } from "unified";
import parse from "remark-parse";
import gfm from "remark-gfm";
const processor = unified().use(parse).use(gfm);
export function parseMarkdown(source: string) {
  return processor.parse(source);
}
