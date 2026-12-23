import { insertNote } from "./insert";
test("保留原文与 UTF-16", () => {
  expect(insertNote("🚀 x", "y", 2)).toBe("🚀\n\ny\n\n x");
  expect(insertNote("a  \n", "y")).toBe("a  \n\ny");
  expect(() => insertNote("🚀", "y", 1)).toThrow();
  expect(insertNote("", "y")).toBe("y");
});
