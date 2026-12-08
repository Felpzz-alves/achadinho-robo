import { afterEach, describe, expect, it, vi } from "vitest";
import { signedMedia } from "@/lib/media";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), sign: vi.fn(), bucket: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: mocks.getUser }, storage: { from: mocks.bucket },
} }));
afterEach(() => vi.resetAllMocks());
describe("owner-only preview signing", () => {
  const user = "abcdef12-1234-1234-1234-123456789abc";
  const path = `${user}/edits/12345678-1234-1234-1234-123456789abc/final.mp4`;
  it("signs the owner's private video for one hour with the session client", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: user } }, error: null });
    mocks.bucket.mockReturnValue({ createSignedUrl: mocks.sign });
    mocks.sign.mockResolvedValue({ data: { signedUrl: "https://example.test/private" }, error: null });
    expect(await signedMedia(path, true)).toBe("https://example.test/private");
    expect(mocks.bucket).toHaveBeenCalledWith("affiliate-media");
    expect(mocks.sign).toHaveBeenCalledWith(path, 3600);
  });
  it("never signs another owner's folder", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "different-user" } }, error: null });
    await expect(signedMedia(path, true)).rejects.toThrow();
    expect(mocks.bucket).not.toHaveBeenCalled();
  });
  it("never signs an editing preview without a signed-in user", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(signedMedia(path, true)).rejects.toThrow();
    expect(mocks.bucket).not.toHaveBeenCalled();
  });
});