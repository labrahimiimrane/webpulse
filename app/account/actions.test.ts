import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({ auth: () => auth() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const repo = { addMonitor: vi.fn(), removeMonitor: vi.fn(), MONITOR_SITE_LIMIT: 3 };
vi.mock("@/lib/workspace/monitors", () => repo);

const { addMonitor, removeMonitor } = await import("./actions");

const IDLE = { status: "idle" } as const;
function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  auth.mockResolvedValue({ userId: "user_1" });
  repo.addMonitor.mockResolvedValue({ ok: true });
});

describe("addMonitor", () => {
  it("adds a normalized website on both devices for the session user", async () => {
    const state = await addMonitor(IDLE, form({ url: "Example.com", device: "both", userId: "user_evil" }));
    expect(state).toEqual({ status: "added", url: "https://example.com/" });
    expect(repo.addMonitor).toHaveBeenCalledWith("user_1", "https://example.com/", ["mobile", "desktop"]);
  });

  it("rejects a non-public or malformed URL on the url field without touching the database", async () => {
    const state = await addMonitor(IDLE, form({ url: "localhost", device: "mobile" }));
    expect(state).toMatchObject({ status: "error", field: "url" });
    expect(repo.addMonitor).not.toHaveBeenCalled();
  });

  it.each(["", "tablet", "constructor", "__proto__"])("rejects device %j", async (device) => {
    const state = await addMonitor(IDLE, form({ url: "example.com", device }));
    expect(state).toEqual({ status: "error", field: "device", message: "Choose Mobile, Desktop or Both." });
    expect(repo.addMonitor).not.toHaveBeenCalled();
  });

  it("explains the site limit and duplicates on the url field", async () => {
    repo.addMonitor.mockResolvedValueOnce({ ok: false, reason: "limit" });
    expect(await addMonitor(IDLE, form({ url: "example.com", device: "mobile" }))).toEqual({
      status: "error",
      field: "url",
      message: "You can monitor up to 3 websites. Remove one to add another.",
    });
    repo.addMonitor.mockResolvedValueOnce({ ok: false, reason: "duplicate" });
    expect(await addMonitor(IDLE, form({ url: "example.com", device: "mobile" }))).toMatchObject({
      message: "This website is already monitored on that device.",
    });
  });

  it("refuses when signed out", async () => {
    auth.mockResolvedValue({ userId: null });
    expect(await addMonitor(IDLE, form({ url: "example.com", device: "mobile" }))).toMatchObject({ status: "error" });
    expect(repo.addMonitor).not.toHaveBeenCalled();
  });

  it("turns an unexpected failure into a generic message and logs only a code", async () => {
    repo.addMonitor.mockRejectedValue(Object.assign(new Error("postgres://secret"), { code: "P1001" }));
    expect(await addMonitor(IDLE, form({ url: "example.com", device: "mobile" }))).toEqual({
      status: "error",
      message: "Something went wrong. Try again.",
    });
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("P1001");
    expect(logged).not.toContain("postgres://");
  });
});

describe("removeMonitor", () => {
  it("removes the normalized website for the session user", async () => {
    expect(await removeMonitor("example.com")).toEqual({ ok: true });
    expect(repo.removeMonitor).toHaveBeenCalledWith("user_1", "https://example.com/");
  });

  it("refuses when signed out and ignores invalid URLs", async () => {
    auth.mockResolvedValue({ userId: null });
    expect(await removeMonitor("example.com")).toEqual({ ok: false });
    auth.mockResolvedValue({ userId: "user_1" });
    expect(await removeMonitor("javascript:alert(1)")).toEqual({ ok: true });
    expect(repo.removeMonitor).not.toHaveBeenCalled();
  });
});
