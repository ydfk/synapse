import { createAlova } from "alova";
import { createServerTokenAuthentication } from "alova/client";
import adapterFetch from "alova/fetch";
import ReactHook from "alova/react";

import { mockAdapter } from "./mock";
import type { TokenResponse } from "./types";

import {
  apiBaseURL,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
  useMock,
  parseResponse,
} from "./transport";
export { apiBaseURL, ApiError, clearAccessToken, getAccessToken } from "./transport";
const { onAuthRequired, onResponseRefreshToken } = createServerTokenAuthentication({
  async login(response) {
    if (!response.ok) return;
    const result = (await response.clone().json()) as TokenResponse;
    if (result.token) setAccessToken(result.token);
  },
  assignToken(method) {
    const token = getAccessToken();
    if (token) {
      method.config.headers.Authorization = `Bearer ${token}`;
    }
  },
  logout: clearAccessToken,
});

export const alovaInstance = createAlova({
  baseURL: apiBaseURL(),
  cacheFor: { GET: 0 },
  statesHook: ReactHook,
  requestAdapter: useMock ? mockAdapter : adapterFetch(),
  beforeRequest: onAuthRequired(),
  responded: onResponseRefreshToken({
    async onSuccess(response, method) {
      return parseResponse(response, method.config.headers.Authorization as string | undefined);
    },
    onError(error) {
      throw error;
    },
  }),
});
