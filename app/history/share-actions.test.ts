import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({ auth: () => auth() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const createShare = vi.fn();
vi.mock("@/lib/workspace/shares", () => ({ createShare: (...args: unknown[]) => createShare(...args) }));

const { createShareLink } = await import("./share-actions");
const A = "00000000-0000-4000-8000-0000000000a1";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  auth.mockResolvedValue({ userId: "user_1" });
});

describe("createShareLink", () => {
  it("shares for the session user only and returns the path and expiry", async () => {
    createShare.mockResolvedValue({ ok: true, path: "/shared/x", expiresAt: "2026-12-30T00:00:00.000Z" });
    expect(await createShareLink(A)).toEqual({ ok: true, path: "/shared/x", expiresAt: "2026-12-30T00:00:00.000Z" });
    expect(createShare.mock.calls[0][0]).toBe("user_1");
    expect(createShare.mock.calls[0][1]).toBe(A);
  });

  it("maps missing and limit results to their messages", async () => {
    createShare.mockResolvedValueOnce({ ok: false, reason: "missing" });
    expect(await createShareLink(A)).toEqual({ ok: false, message: "This saved analysis isn't in your account." });
    createShare.mockResolvedValueOnce({ ok: false, reason: "limit" });
    expect(await createShareLink(A)).toEqual({
      ok: false,
      message: "You can have up to 20 active share links. Revoke one on your Account page to create another.",
    });
  });

  it("refuses when signed out without touching the database", async () => {
    auth.mockResolvedValue({ userId: null });
    expect(await createShareLink(A)).toEqual({ ok: false, message: "Sign in again to share reports." });
    expect(createShare).not.toHaveBeenCalled();
  });

  it("turns failures into a generic message and logs only a code", async () => {
    createShare.mockRejectedValue(Object.assign(new Error("token TTTT leaked postgres://x"), { code: "P2002" }));
    expect(await createShareLink(A)).toEqual({ ok: false, message: "Something went wrong. Try again." });
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("P2002");
    expect(logged).not.toMatch(/TTTT|postgres/);
  });
});
