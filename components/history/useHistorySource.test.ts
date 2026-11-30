import { describe, expect, it, vi } from "vitest";

// The hook module imports the server actions and Clerk; only the wrapper is under test here.
vi.mock("@/app/history/actions", () => ({
  listAccountHistory: vi.fn(),
  getAccountHistoryEntry: vi.fn(),
  deleteAccountHistoryEntry: vi.fn(),
  clearAccountHistory: vi.fn(),
}));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: false, isSignedIn: false }) }));

const { neverThrows } = await import("./useHistorySource");

describe("neverThrows", () => {
  it("turns a rejected action into { ok: false }", async () => {
    const action = vi.fn((id: string): Promise<{ ok: false }> => Promise.reject(new TypeError(`Failed to fetch ${id}`)));
    await expect(neverThrows(action)("abc")).resolves.toEqual({ ok: false });
    expect(action).toHaveBeenCalledWith("abc");
  });

  it("passes a resolved result through unchanged", async () => {
    const ok = { ok: true as const, value: [1, 2] };
    await expect(neverThrows(async () => ok)()).resolves.toBe(ok);
    await expect(neverThrows(async () => ({ ok: false as const }))()).resolves.toEqual({ ok: false });
  });
});
