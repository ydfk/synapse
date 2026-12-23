import { useLibrary } from "./library-store";
import { useSession } from "./session-store";
test("展开集合隔离", () => {
  useLibrary.getState().toggle("a");
  expect(useLibrary.getState().expanded.has("a")).toBe(true);
  useSession.setState({ profile: { id: "b", username: "b", createdAt: "", updatedAt: "" } });
  expect(useLibrary.getState().expanded.size).toBe(0);
});
