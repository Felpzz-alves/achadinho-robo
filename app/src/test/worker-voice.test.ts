// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleWorkerRequest } from "@/lib/worker-api.server";
import { HOUSE_VOICE_USER_ID } from "@/lib/voice-credentials.server";

const mocks = vi.hoisted(() => ({ from: vi.fn(), decrypt: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/credentials.server", () => ({ decryptUserCredential: mocks.decrypt }));
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("worker elevenlabs_key plan selection", () => {
  const userId = "12345678-1234-1234-1234-123456789abc";
  function setup(plan: string, status = "active", trialEnds = "2099-01-01T00:00:00Z", house = true, own = true) {
    vi.stubEnv("WORKER_SECRET", "unit-test-worker-token");
    vi.stubEnv("USER_CREDENTIAL_ENCRYPTION_SECRET", "unit-test-encryption-secret");
    const lookups: string[] = [];
    mocks.decrypt.mockResolvedValue("unit-test-decrypted-placeholder");
    mocks.from.mockImplementation((table: string) => ({ select: () => ({ eq: (_column: string, id: string) => ({ maybeSingle: async () => {
      if (table === "subscriptions") return { data: { plan, status, trial_ends_at: trialEnds }, error: null };
      lookups.push(id);
      return { data: (id === HOUSE_VOICE_USER_ID ? house : own) ? { ciphertext: "unit-test-ciphertext-placeholder" } : null, error: null };
    } }) }) }));
    return lookups;
  }
  const request = (token = "unit-test-worker-token") => new Request("https://app.test/api/public/worker", {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ op: "elevenlabs_key", user_id: userId }),
  });
  it.each(["Max", "Studio"])("%s active uses only the house credential and preserves response shape", async (plan) => {
    const lookups = setup(plan);
    const response = await handleWorkerRequest(request());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(Object.keys(body)).toEqual(["key"]);
    expect(typeof body.key === "string").toBe(true);
    expect(lookups).toEqual([HOUSE_VOICE_USER_ID]);
    expect(mocks.decrypt).toHaveBeenCalledOnce();
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
  it.each(["Max", "Studio"])("%s valid trial uses the house account", async (plan) => {
    const lookups = setup(plan, "trial");
    expect((await handleWorkerRequest(request())).status).toBe(200);
    expect(lookups).toEqual([HOUSE_VOICE_USER_ID]);
  });
  it.each(["Básico", "Pro"])("%s always uses the user's own credential", async (plan) => {
    const lookups = setup(plan);
    expect((await handleWorkerRequest(request())).status).toBe(200);
    expect(lookups).toEqual([userId]);
  });
  it.each(["canceled", "past_due", "trial"])("%s without valid premium access does not read the house credential", async (status) => {
    const lookups = setup("Studio", status, "2000-01-01T00:00:00Z");
    expect((await handleWorkerRequest(request())).status).toBe(200);
    expect(lookups).toEqual([userId]);
  });
  it("falls back to the user's key when the house credential is absent", async () => {
    const lookups = setup("Max", "active", "2099-01-01T00:00:00Z", false);
    expect((await handleWorkerRequest(request())).status).toBe(200);
    expect(lookups).toEqual([HOUSE_VOICE_USER_ID, userId]);
  });
  it("returns 404 when no usable credential exists", async () => {
    setup("Pro", "active", "2099-01-01T00:00:00Z", true, false);
    const response = await handleWorkerRequest(request());
    expect(response.status).toBe(404);
    expect(Object.keys(await response.json())).toEqual(["error"]);
    expect(mocks.decrypt).not.toHaveBeenCalled();
  });
  it("rejects unauthorized requests before looking up or decrypting credentials", async () => {
    setup("Studio");
    expect((await handleWorkerRequest(request("wrong"))).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.decrypt).not.toHaveBeenCalled();
  });
});