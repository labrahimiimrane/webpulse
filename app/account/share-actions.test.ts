import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({ auth: () => auth() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const revokeShare = vi.fn();
vi.mock("@/lib/workspace/shares", () => ({ revokeShare: (...args: unknown[]) => revokeShare(...args) }));

const { revokeShareLink } = await import("./share-actions");
const S = "00000000-0000-4000-8000-0000000000b1";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("revokeShareLink", () => {
  it("revokes for the session user", async () => {
    auth.mockResolvedValue({ userId: "user_1" });
    expect(await revokeShareLink(S)).toEqual({ ok: true });
    expect(revokeShare).toHaveBeenCalledWith("user_1", S);
  });

  it("refuses when signed out", async () => {
    auth.mockResolvedValue({ userId: null });
    expect(await revokeShareLink(S)).toEqual({ ok: false });
    expect(revokeShare).not.toHaveBeenCalled();
  });

  it("reports failure and logs only a code", async () => {
    auth.mockResolvedValue({ userId: "user_1" });
    revokeShare.mockRejectedValue(Object.assign(new Error("postgres://x"), { code: "P1001" }));
    expect(await revokeShareLink(S)).toEqual({ ok: false });
    expect(vi.mocked(console.error).mock.calls.flat().join(" ")).not.toContain("postgres");
  });
});
