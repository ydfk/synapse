import study from "./study";
import assistant from "./assistant";
import library from "./library";
import { createAlovaMockAdapter } from "@alova/mock";
import userMock from "./user";

export const mockAdapter = createAlovaMockAdapter([userMock, library, assistant, study], {
  httpAdapter: () => {
    throw new Error("未注册的 Mock 请求");
  },
  mockRequestLogger: false,
  delay: import.meta.env.MODE === "test" ? 1 : 300,
  matchMode: "methodurl",
});
