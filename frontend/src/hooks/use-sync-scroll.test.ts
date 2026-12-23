import { progress } from "./use-sync-scroll";
test("滚动比例限制", () => {
  for (const [height, top, want] of [
    [100, 0, 0],
    [500, 0, 0],
    [500, 200, 0.5],
    [500, 400, 1],
    [500, 600, 1],
  ]) {
    const el = document.createElement("div");
    Object.defineProperties(el, { clientHeight: { value: 100 }, scrollHeight: { value: height } });
    el.scrollTop = top;
    expect(progress(el)).toBe(want);
  }
});
