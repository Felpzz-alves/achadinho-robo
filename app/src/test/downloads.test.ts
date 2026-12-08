// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";
import type { Product } from "@/lib/store";

const { sign } = vi.hoisted(() => ({ sign: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ createSignedUrl: sign }) } },
}));
import { downloadVideo, prepareVideoZip } from "@/lib/downloads";

const product: Product = {
  id: "p",
  nome: "Vestido",
  link: "",
  subId: "",
  palavra: "",
  hashtags: "",
  roteiro: "",
  etapa: "Aprovado",
  data: "",
  reelLink: "",
  finalPath: "u/final.mp4",
  legenda: "Minha legenda ✨",
};
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
describe("private finished video downloads", () => {
  it("individual downloads use a 60-second signed attachment named after the product", async () => {
    sign.mockResolvedValue({ data: { signedUrl: "https://example.test/private" }, error: null });
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign } });
    await downloadVideo(product);
    expect(sign).toHaveBeenCalledWith("u/final.mp4", 60, { download: "Vestido.mp4" });
    expect(assign).toHaveBeenCalledWith("https://example.test/private");
  });
  it("ZIP pairs each video and caption, preserves duplicate names, and reaches 100%", async () => {
    sign.mockResolvedValue({ data: { signedUrl: "https://example.test/private" }, error: null });
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) =>
        Promise.resolve(
          init?.method === "HEAD"
            ? new Response(null, { headers: { "content-length": "4" } })
            : new Response(new Uint8Array([1, 2, 3, 4])),
        ),
      ),
    );
    const progress = vi.fn();
    const blob = await prepareVideoZip([product, { ...product, id: "second" }], true, progress);
    expect(blob).not.toBeNull();
    if (!blob) throw new Error("Expected ZIP");
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual([
      "001-Vestido.mp4",
      "001-Vestido.txt",
      "002-Vestido.mp4",
      "002-Vestido.txt",
    ]);
    expect(await zip.file("001-Vestido.txt")?.async("string")).toBe("Minha legenda ✨");
    expect(Array.from((await zip.file("002-Vestido.mp4")?.async("uint8array")) ?? [])).toEqual([
      1, 2, 3, 4,
    ]);
    expect(progress).toHaveBeenLastCalledWith(100);
  });
  it("captions can be omitted from the archive", async () => {
    sign.mockResolvedValue({ data: { signedUrl: "https://example.test/private" }, error: null });
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) =>
        Promise.resolve(
          init?.method === "HEAD"
            ? new Response(null, { headers: { "content-length": "1" } })
            : new Response(new Uint8Array([1])),
        ),
      ),
    );
    const blob = await prepareVideoZip([product], false, vi.fn());
    if (!blob) throw new Error("Expected ZIP");
    expect(Object.keys((await JSZip.loadAsync(await blob.arrayBuffer())).files)).toEqual([
      "001-Vestido.mp4",
    ]);
  });
  it("warns and cancels before fetching very large videos", async () => {
    sign.mockResolvedValue({ data: { signedUrl: "https://example.test/private" }, error: null });
    const fetcher = vi.fn(() =>
      Promise.resolve(
        new Response(null, { headers: { "content-length": String(501 * 1024 * 1024) } }),
      ),
    );
    const confirm = vi.fn(() => false);
    vi.stubGlobal("fetch", fetcher);
    vi.stubGlobal("window", { confirm });
    expect(await prepareVideoZip([product], true, vi.fn())).toBeNull();
    expect(confirm).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
