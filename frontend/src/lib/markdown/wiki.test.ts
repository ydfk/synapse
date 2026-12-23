import { parseWiki } from "./wiki";
test("与 Goldmark 使用相同夹具", () => {
  const links = parseWiki(
    "# [[ 中文 ]] [[中文]]\r\n\r\n> [[Vue]] [[vue]]\r\n\r\n\\[[忽略]] \\\\[[Go]] `[[代码]]` [[[链接]]](url) ![[[图片]]](url)\r\n\r\n    [[代码块]]\r\n\r\n[[id:00000000-0000-4000-8000-000000000ABC]] [[未完成\r\n跨行]]\r\n\r\n<div>[[HTML]]</div>"
  );
  expect(links.map((l) => l.key)).toEqual([
    "中文",
    "vue",
    "go",
    "00000000-0000-4000-8000-000000000abc",
  ]);
  expect(links[1].label).toBe("Vue");
});
