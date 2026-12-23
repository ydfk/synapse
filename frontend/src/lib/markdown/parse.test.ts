import { parseMarkdown } from "./parse";
test("保留 GFM 节点和源码范围", () => {
  const source = "# 标题\n\n段落 `代码`\n\n> 引用\n\n~~~js\na\n~~~\n\n|名称|\n|---|\n|值|";
  const root = parseMarkdown(source);
  expect(root.children.map((n) => n.type)).toEqual([
    "heading",
    "paragraph",
    "blockquote",
    "code",
    "table",
  ]);
  const p = root.children[1];
  if (p.type !== "paragraph") throw Error();
  const code = p.children[1];
  expect(code.type).toBe("inlineCode");
  expect(source.slice(code.position?.start.offset, code.position?.end.offset)).toBe("`代码`");
});
