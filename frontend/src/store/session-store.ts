import { create } from "zustand";
import { ApiError, clearAccessToken, getAccessToken } from "@/lib/api";
import { getProfile, login } from "@/lib/api/methods/user";
import type { UserResponse, Credentials } from "@/lib/api/types";
type Session = {
  status: "checking" | "guest" | "ready" | "error";
  profile: UserResponse | null;
  bootstrap: () => Promise<void>;
  signIn: (credentials: Credentials) => Promise<void>;
  logout: () => void;
};
let generation = 0;
export const useSession = create<Session>((set, get) => ({
  status: "checking",
  profile: null,
  logout() {
    generation++;
    clearAccessToken();
    set({ status: "guest", profile: null });
  },
  async signIn(credentials) {
    await login(credentials).send();
    await get().bootstrap();
  },
  async bootstrap() {
    const request = ++generation;
    const token = getAccessToken();
    if (!token) {
      set({ status: "guest", profile: null });
      return;
    }
    set({ status: "checking", profile: null });
    try {
      const profile = await getProfile().send();
      if (request === generation && token === getAccessToken()) set({ status: "ready", profile });
    } catch (error) {
      if (request !== generation) return;
      if (error instanceof ApiError && [401, 404].includes(error.status)) get().logout();
      else set({ status: "error", profile: null });
    }
  },
}));
window.addEventListener("synapse:expired", () => useSession.getState().logout());
window.addEventListener("storage", (event) => {
  if (event.key === "web-starter-token" || event.key === null)
    void useSession.getState().bootstrap();
});
