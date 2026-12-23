import type { Problem } from "./types";
const TOKEN_KEY = "web-starter-token";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly problem: Problem
  ) {
    super(problem.detail);
    this.name = "ApiError";
  }
}

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearAccessToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function apiBaseURL(originValue = import.meta.env.VITE_API_BASE_URL) {
  const origin = originValue?.trim().replace(/(?:\/api)?\/?$/, "");
  return origin ? `${origin}/api` : "/api";
}

export function setAccessToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}
export const useMock = import.meta.env.VITE_USE_MOCK === "true";
export async function parseResponse(response: Response, authorization?: string) {
  if (!response.ok) {
    const fallback = { status: response.status, title: response.statusText, detail: "请求失败" };
    const value = await response
      .clone()
      .json()
      .catch(() => null);
    const problem: Problem =
      typeof value?.detail === "string"
        ? { ...fallback, ...value, status: response.status }
        : fallback;
    if (
      response.status === 401 &&
      getAccessToken() &&
      authorization === "Bearer " + getAccessToken()
    ) {
      clearAccessToken();
      window.dispatchEvent(new Event("synapse:expired"));
    }
    throw new ApiError(response.status, problem);
  }
  return response.status === 204 ? undefined : response.json();
}
export async function authorizedFetch(path: string, options: RequestInit = {}) {
  if (useMock || !/^\/[a-z]/.test(path)) throw new Error("请求路径不可用");
  const headers = new Headers(options.headers);
  const token = getAccessToken();
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(apiBaseURL() + path, { ...options, headers, redirect: "error" });
  if (!response.ok) await parseResponse(response, headers.get("Authorization") ?? undefined);
  return response;
}
