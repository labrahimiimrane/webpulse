import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const verifyWebhook = vi.fn();
vi.mock("@clerk/nextjs/webhooks", () => ({ verifyWebhook: (...args: unknown[]) => verifyWebhook(...args) }));
const deleteAccountData = vi.fn();
vi.mock("@/lib/workspace/account-data", () => ({ deleteAccountData: (...args: unknown[]) => deleteAccountData(...args) }));

const { POST } = await import("./route");

const USER = "user_secret_42";
const request = () => new NextRequest("http://localhost/api/webhooks/clerk", { method: "POST", body: "{}" });
const logged = () =>
  [...vi.mocked(console.info).mock.calls, ...vi.mocked(console.error).mock.calls].flat().join(" ");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "whsec_test");
  deleteAccountData.mockResolvedValue({ shares: 1, monitors: 2, analyses: 3, projects: 1 });
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/webhooks/clerk", () => {
  it("refuses every request when the signing secret isn't configured", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "");
    const res = await POST(request());
    expect(res.status).toBe(503);
    expect(verifyWebhook).not.toHaveBeenCalled();
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  it("answers 400 and deletes nothing when the signature doesn't verify", async () => {
    verifyWebhook.mockRejectedValue(new Error("No matching signature found"));
    const res = await POST(request());
    expect(res.status).toBe(400);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  it("deletes the account's data on user.deleted and logs counts only, uncached", async () => {
    verifyWebhook.mockResolvedValue({ type: "user.deleted", data: { id: USER, deleted: true, object: "user" } });
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(deleteAccountData).toHaveBeenCalledWith(USER);
    expect(logged()).toContain('"analyses":3');
    expect(logged()).not.toContain(USER);
  });

  it.each([
    { type: "user.created", data: { id: USER } },
    { type: "user.deleted", data: { deleted: true, object: "user" } },
    { type: "user.deleted", data: { id: "", deleted: true, object: "user" } },
  ])("acknowledges $type without a usable id and deletes nothing", async (event) => {
    verifyWebhook.mockResolvedValue(event);
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  it("answers 500 on a database failure and logs only the error code", async () => {
    verifyWebhook.mockResolvedValue({ type: "user.deleted", data: { id: USER, deleted: true, object: "user" } });
    deleteAccountData.mockRejectedValue(
      Object.assign(new Error(`connect postgres://admin:pw@db.example failed for ${USER}`), { code: "P1001" }),
    );
    const res = await POST(request());
    expect(res.status).toBe(500);
    expect(logged()).toContain("P1001");
    expect(logged()).not.toMatch(/postgres:\/\/|user_secret_42/);
  });
});
