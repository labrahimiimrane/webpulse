import { beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { psiResponseSchema } from "@/lib/pagespeed/schema";

const auth = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({ auth: () => auth() }));

// after() callbacks are collected so each test runs them explicitly, like Next does after the response.
const scheduled: (() => Promise<void>)[] = [];
const connection = vi.fn(async () => {});
vi.mock("next/server", () => ({
  connection: () => connection(),
  after: (fn: () => Promise<void>) => void scheduled.push(fn),
}));

const saveAnalysis = vi.fn();
vi.mock("./saved-analyses", () => ({ saveAnalysis: (...args: unknown[]) => saveAnalysis(...args) }));

const { saveReportToAccount } = await import("./save-report");

const input = { url: "https://example.com/", strategy: "mobile" as const, snapshot: psiResponseSchema.parse(fixture) };

beforeEach(() => {
  vi.clearAllMocks();
  scheduled.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("saveReportToAccount", () => {
  it("does nothing when signed out", async () => {
    auth.mockResolvedValue({ userId: null });
    await saveReportToAccount(input);
    expect(connection).toHaveBeenCalledTimes(1);
    expect(scheduled).toHaveLength(0);
    expect(saveAnalysis).not.toHaveBeenCalled();
  });

  it("schedules a manual save for the session user after the response", async () => {
    auth.mockResolvedValue({ userId: "user_1" });
    saveAnalysis.mockResolvedValue(undefined);
    await saveReportToAccount(input);
    expect(saveAnalysis).not.toHaveBeenCalled();
    expect(scheduled).toHaveLength(1);
    await scheduled[0]();
    expect(saveAnalysis).toHaveBeenCalledWith("user_1", input, "manual");
  });

  it("logs only the error code when the save fails", async () => {
    auth.mockResolvedValue({ userId: "user_secret_9" });
    saveAnalysis.mockRejectedValue(
      Object.assign(new Error("connect postgres://admin:pw@db.example failed for user_secret_9 https://example.com/"), { code: "P1001" }),
    );
    await saveReportToAccount(input);
    await expect(scheduled[0]()).resolves.toBeUndefined();
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("P1001");
    expect(logged).not.toMatch(/postgres:\/\/|user_secret_9|example\.com/);
  });
});
