import { describe, expect, it, vi } from "vitest";
import { AUTH_UNEXPECTED, runAttempt, runGuarded } from "./auth-request";

const clerkError = { message: "Password is incorrect.", longMessage: "Password is incorrect. Try again." };

describe("runAttempt", () => {
  it("clears the previous error before the call, and succeeds without failing", async () => {
    const order: string[] = [];
    const clear = vi.fn(() => order.push("clear"));
    const fail = vi.fn();
    const action = vi.fn(async () => {
      order.push("action");
      return { error: null };
    });
    expect(await runAttempt({ clear, fail }, action)).toBe(true);
    expect(order).toEqual(["clear", "action"]);
    expect(fail).not.toHaveBeenCalled();
  });

  it("records a Clerk error and reports failure", async () => {
    const fail = vi.fn();
    expect(await runAttempt({ clear: vi.fn(), fail }, async () => ({ error: clerkError }))).toBe(false);
    expect(fail).toHaveBeenCalledWith(null, clerkError);
  });

  it("lets a thrown error propagate (runGuarded turns it into AUTH_UNEXPECTED)", async () => {
    const fail = vi.fn();
    await expect(runAttempt({ clear: vi.fn(), fail }, () => Promise.reject(new Error("offline")))).rejects.toThrow("offline");
    expect(fail).not.toHaveBeenCalled();
  });
});

describe("runGuarded", () => {
  const deps = (busy = false) => ({ isBusy: () => busy, setPending: vi.fn(), fail: vi.fn() });

  it("ignores a submit while busy (no double submit)", async () => {
    const d = deps(true);
    const work = vi.fn(async () => true);
    await runGuarded(d, work);
    expect(work).not.toHaveBeenCalled();
    expect(d.setPending).not.toHaveBeenCalled();
  });

  it("stays busy when the work resolves true (navigating away)", async () => {
    const d = deps();
    await runGuarded(d, async () => true);
    expect(d.setPending.mock.calls).toEqual([[true]]);
    expect(d.fail).not.toHaveBeenCalled();
  });

  it.each([false, undefined])("clears busy when the work resolves %s", async (result) => {
    const d = deps();
    await runGuarded(d, async () => result);
    expect(d.setPending.mock.calls).toEqual([[true], [false]]);
    expect(d.fail).not.toHaveBeenCalled();
  });

  it("shows AUTH_UNEXPECTED and clears busy when the work throws", async () => {
    const d = deps();
    await expect(runGuarded(d, () => Promise.reject(new Error("blocked script")))).resolves.toBeUndefined();
    expect(d.fail).toHaveBeenCalledWith(AUTH_UNEXPECTED);
    expect(d.setPending.mock.calls).toEqual([[true], [false]]);
  });
});
