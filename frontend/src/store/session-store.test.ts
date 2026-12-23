import { useSession } from "./session-store";
import { setAccessToken, getAccessToken, ApiError } from "@/lib/api/transport";
import { vi } from "vitest";
const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/methods/user", () => ({ getProfile: () => ({ send }) }));
test("退出后忽略旧响应", async () => {
  setAccessToken("a");
  send.mockResolvedValueOnce({ username: "old" });
  const pending = useSession.getState().bootstrap();
  useSession.getState().logout();
  await pending;
  expect(useSession.getState().profile).toBeNull();
});
test("断网可重试，失效退出", async () => {
  setAccessToken("b");
  send.mockRejectedValueOnce(new Error());
  await useSession.getState().bootstrap();
  expect(getAccessToken()).toBe("b");
  expect(useSession.getState().status).toBe("error");
  send.mockRejectedValueOnce(new ApiError(401, { status: 401, title: "", detail: "" }));
  await useSession.getState().bootstrap();
  expect(useSession.getState().status).toBe("guest");
});
