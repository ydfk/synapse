import { apiBaseURL, parseResponse, setAccessToken, getAccessToken } from "./transport";
test("地址与空响应", async () => {
  expect(apiBaseURL("")).toBe("/api");
  expect(apiBaseURL("https://example.org/api/")).toBe("https://example.org/api");
  await expect(parseResponse(new Response(null, { status: 204 }))).resolves.toBeUndefined();
});
test("只有当前会话的401清除凭据", async () => {
  setAccessToken("new");
  for (const status of [404, 401]) {
    await expect(
      parseResponse(new Response("bad", { status }), "Bearer old")
    ).rejects.toMatchObject({ status });
    expect(getAccessToken()).toBe("new");
  }
  await expect(
    parseResponse(new Response('{"detail":"过期"}', { status: 401 }), "Bearer new")
  ).rejects.toThrow("过期");
  expect(getAccessToken()).toBeNull();
});
