import { extractPoints } from "./annotations";
test("提取和定位四种标注", () => {
  const source =
    "==A==\n\n" +
    ["重点", "易错点", "面试高频", "待深入"]
      .map((k) => "> [!" + k + "]\n> 正文 ==内嵌==")
      .join("\n\n") +
    "\n\n`==跳过==`\n~~~\n==跳过==\n~~~";
  const points = extractPoints(source);
  expect(points).toHaveLength(5);
  expect(points[2].kind).toBe("易错点");
  expect(points[3].text).toContain("正文");
});
test("转义和残缺语法", () => {
  expect(extractPoints("\\==跳过==\n== 跳过==\n====\n==跨\n行==\n==未完")).toEqual([]);
  const [a, b] = extractPoints("==重复== ==重复==");
  expect(a.id).not.toBe(b.id);
});
