function gap(text: string, tail: boolean) {
  if (!text) return "";
  const count = (tail ? text.match(/\n+$/) : text.match(/^\n+/))?.[0].length ?? 0;
  return "\n".repeat(Math.max(0, 2 - count));
}
export function insertNote(source: string, note: string, offset = source.length) {
  if (
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > source.length ||
    (/[\uD800-\uDBFF]/.test(source.charAt(offset - 1)) &&
      /[\uDC00-\uDFFF]/.test(source.charAt(offset)))
  )
    throw new Error("光标无效");
  const left = source.slice(0, offset),
    right = source.slice(offset);
  return left + gap(left, true) + note.trim() + gap(right, false) + right;
}
