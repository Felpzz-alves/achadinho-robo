// @vitest-environment node
import { describe, expect, it, vi, afterEach } from "vitest";
import {
  workerAuthorized,
  workerRequestSchema,
  handleWorkerRequest,
  executeWorkerOperation,
} from "@/lib/worker-api.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const mockFrom = vi.hoisted(() => vi.fn());
const mockHeadline = vi.hoisted(() => vi.fn());
const mockNarration = vi.hoisted(() => vi.fn());
const mockIdentify = vi.hoisted(() => vi.fn());
const mockRpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mockFrom, rpc: mockRpc },
}));
vi.mock("@/lib/ai/headline.server", () => ({ generateHeadline: mockHeadline }));
vi.mock("@/lib/ai/narration.server", () => ({ generateNarration: mockNarration }));
vi.mock("@/lib/ai/identify.server", () => ({ identifyProduct: mockIdentify }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("worker API authentication", () => {
  it("protects headlines with the same worker token and returns AI failures as 502", async () => {
    vi.stubEnv("WORKER_SECRET", "test-only-worker-token");
    const body = {
      op: "headline",
      product_id: "12345678-1234-1234-1234-123456789abc",
      frames: [btoa("\xff\xd8\xff\x00\xff\xd9")],
    };
    const makeRequest = (token: string) =>
      new Request("https://app.test/api/public/worker", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    expect((await handleWorkerRequest(makeRequest("wrong"))).status).toBe(401);
    expect(mockFrom).not.toHaveBeenCalled();
    const p = { nome: "Blusa", categoria: "Moda", beneficios: "Leve" };
    const eq = vi
      .fn()
      .mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: p, error: null }) });
    const select = vi.fn().mockReturnValue({ eq });
    mockFrom.mockReturnValue({ select });
    mockHeadline.mockResolvedValue({ text: "Essa blusa mudou meu look", emojis: "👚✨" });
    const success = await handleWorkerRequest(makeRequest("test-only-worker-token"));
    expect(success.status).toBe(200);
    expect(await success.json()).toEqual({ text: "Essa blusa mudou meu look", emojis: "👚✨" });
    expect(select).toHaveBeenCalledWith(
      "nome,categoria,beneficios,palavra,subcategoria,hook_text,falar_preco,preco",
    );
    expect(eq).toHaveBeenCalledWith("id", body.product_id);
    mockHeadline.mockRejectedValue(new Error("test failure"));
    const failed = await handleWorkerRequest(makeRequest("test-only-worker-token"));
    expect(failed.status).toBe(502);
    expect(await failed.json()).toHaveProperty("error");
    mockHeadline.mockRejectedValue(
      Object.assign(new Error("provider error"), {
        statusCode: 403,
        responseBody: JSON.stringify({ message: "AI access is disabled for this workspace." }),
      }),
    );
    const denied = await handleWorkerRequest(makeRequest("test-only-worker-token"));
    expect(denied.status).toBe(403);
    expect(await denied.json()).toEqual({ error: "AI access is disabled for this workspace." });
  });
  it("requires the exact configured bearer token", async () => {
    const fixture = "worker-api-unit-test-token-not-a-real-secret";
    expect(await workerAuthorized(`Bearer ${fixture}`, fixture)).toBe(true);
    expect(await workerAuthorized("Bearer wrong", fixture)).toBe(false);
    expect(await workerAuthorized(`Bearer ${fixture}extra`, fixture)).toBe(false);
    expect(await workerAuthorized(`Basic ${fixture}`, fixture)).toBe(false);
    expect(await workerAuthorized(null, fixture)).toBe(false);
    expect(await workerAuthorized("Bearer anything", undefined)).toBe(false);
  });
  it("fails closed without configuration and rejects unauthenticated requests", async () => {
    vi.stubEnv("WORKER_SECRET", "");
    expect(
      (await handleWorkerRequest(new Request("https://app.test/api/worker", { method: "POST" })))
        .status,
    ).toBe(503);
    vi.stubEnv("WORKER_SECRET", "test-only-worker-token");
    const response = await handleWorkerRequest(
      new Request("https://app.test/api/worker", { method: "POST" }),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });
  it("handles an authorized request and rejects forbidden operations before admin access", async () => {
    vi.stubEnv("WORKER_SECRET", "test-only-worker-token");
    const query = { eq: vi.fn(), limit: vi.fn() };
    query.eq.mockReturnValue(query);
    query.limit.mockResolvedValue({ data: [{ id: "queued-job" }], error: null });
    mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue(query) });
    const request = (body: unknown) =>
      new Request("https://app.test/api/public/worker", {
        method: "POST",
        headers: {
          Authorization: "Bearer test-only-worker-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    const response = await handleWorkerRequest(
      request({ op: "select", table: "edit_jobs", filters: { status: "eq.queued" }, limit: 5 }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual([{ id: "queued-job" }]);
    expect(query.eq).toHaveBeenCalledWith("status", "queued");
    expect(query.limit).toHaveBeenCalledWith(5);
    mockFrom.mockClear();
    const forbidden = await handleWorkerRequest(
      request({ op: "select", table: "user_credentials", filters: {} }),
    );
    expect(forbidden.status).toBe(400);
    expect(await forbidden.json()).toHaveProperty("error");
    expect(mockFrom).not.toHaveBeenCalled();
  });
});

describe("worker API whitelist and validation", () => {
  it("allows posting choice select and worker updates without widening tables", async () => {
    expect(
      workerRequestSchema.safeParse({
        op: "update",
        table: "produtos",
        filters: { id: "eq.own-product" },
        values: { modo_postagem: "fila", postar_em: "2026-12-02 18:45" },
      }).success,
    ).toBe(true);
    expect(
      workerRequestSchema.safeParse({
        op: "select",
        table: "produtos",
        filters: {},
        columns: "modo_postagem,postar_em",
      }).success,
    ).toBe(true);
    const body = workerRequestSchema.parse({
      op: "update",
      table: "produtos",
      filters: { id: "eq.own-product" },
      values: {
        modo_postagem: "agendado",
        postar_em: "2026-12-02 18:45",
        pipeline: "Agendado",
        error_message: "",
      },
    });
    const query = {
      eq: vi.fn(),
      select: vi.fn().mockResolvedValue({ data: [{ id: "own-product" }], error: null }),
    };
    query.eq.mockReturnValue(query);
    const update = vi.fn().mockReturnValue(query);
    const admin = {
      from: vi.fn().mockReturnValue({ update }),
    } as unknown as SupabaseClient<Database>;
    await executeWorkerOperation(body, admin);
    expect(update).toHaveBeenCalledWith({
      modo_postagem: "agendado",
      postar_em: "2026-12-02 18:45",
      pipeline: "Agendado",
      error_message: "",
    });
  });
  it("selects every requested editing column without renaming hashtags_list", async () => {
    const columns =
      "legenda_video,legenda_opcoes,hook_text,falar_preco,preco,subcategoria,hashtags_list";
    const body = workerRequestSchema.parse({
      op: "select",
      table: "produtos",
      filters: {},
      columns,
    });
    const row = {
      legenda_video: true,
      legenda_opcoes: {
        estilo: "contorno",
        cor: "branco",
        posicao: "baixo",
        fonte: "moderna",
        maiusculas: true,
      },
      hook_text: "Minha blusa",
      falar_preco: true,
      preco: 21.99,
      subcategoria: "Blusa",
      hashtags_list: ["#blusa"],
    };
    const select = vi
      .fn()
      .mockReturnValue({ limit: vi.fn().mockResolvedValue({ data: [row], error: null }) });
    const admin = {
      from: vi.fn().mockReturnValue({ select }),
    } as unknown as SupabaseClient<Database>;
    expect(await executeWorkerOperation(body, admin)).toEqual([row]);
    expect(select).toHaveBeenCalledWith(columns);
  });
  it("allows selecting subtitle JSON on products and per-user settings", async () => {
    const options = {
      estilo: "contorno",
      cor: "branco",
      posicao: "baixo",
      fonte: "moderna",
      maiusculas: true,
    };
    for (const table of ["produtos", "configuracoes"] as const) {
      const body = workerRequestSchema.parse({
        op: "select",
        table,
        filters: {},
        columns: "legenda_opcoes",
      });
      const select = vi
        .fn()
        .mockReturnValue({
          limit: vi.fn().mockResolvedValue({ data: [{ legenda_opcoes: options }], error: null }),
        });
      const admin = {
        from: vi.fn().mockReturnValue({ select }),
      } as unknown as SupabaseClient<Database>;
      expect(await executeWorkerOperation(body, admin)).toEqual([{ legenda_opcoes: options }]);
      expect(select).toHaveBeenCalledWith("legenda_opcoes");
    }
  });
  it("validates narration UUIDs, optional hooks and the same 1–4 JPEG frame limits", () => {
    const body = { op: "narration", product_id: "12345678-1234-1234-1234-123456789abc" };
    const frame = btoa("\xff\xd8\xff\x00\xff\xd9");
    for (const count of [0, 1, 4, 5])
      expect(
        workerRequestSchema.safeParse({ ...body, frames: Array(count).fill(frame) }).success,
      ).toBe(count >= 1 && count <= 4);
    for (const hook of [undefined, "Achei a blusa mais linda da Shopee!"])
      expect(
        workerRequestSchema.safeParse({ ...body, frames: [frame], ...(hook ? { hook } : {}) })
          .success,
      ).toBe(true);
    for (const hook of [
      "",
      "x".repeat(61),
      "👗",
      "[excited] Blusa!",
      "Esse vestido mudou. Mais texto.",
    ])
      expect(workerRequestSchema.safeParse({ ...body, frames: [frame], hook }).success).toBe(false);
    for (const frameValue of [
      `data:image/jpeg;base64,${frame}`,
      "!!!!",
      btoa("not JPEG"),
      Buffer.alloc(400 * 1024 + 1).toString("base64"),
    ])
      expect(workerRequestSchema.safeParse({ ...body, frames: [frameValue] }).success).toBe(false);
    expect(
      workerRequestSchema.safeParse({ ...body, product_id: "bad", frames: [frame] }).success,
    ).toBe(false);
  });
  it("allows select only on editing and campaign tables", () => {
    for (const table of [
      "produtos",
      "edit_jobs",
      "profiles",
      "configuracoes",
      "campanhas",
      "campanha_metricas",
    ]) {
      expect(workerRequestSchema.safeParse({ op: "select", table, filters: {} }).success).toBe(
        true,
      );
    }
    for (const table of [
      "postagens",
      "user_credentials",
      "subscriptions",
      "user_roles",
      "shopee_credentials",
    ]) {
      expect(workerRequestSchema.safeParse({ op: "select", table, filters: {} }).success).toBe(
        false,
      );
    }
  });
  it("allows editing and campaign updates, and insert only on postagens", () => {
    for (const table of [
      "produtos",
      "edit_jobs",
      "profiles",
      "configuracoes",
      "postagens",
      "campanhas",
    ]) {
      expect(
        workerRequestSchema.safeParse({
          op: "update",
          table,
          filters: { id: "eq.X" },
          values: { status: "processing" },
        }).success,
      ).toBe(["produtos", "edit_jobs", "campanhas", "campanha_metricas"].includes(table));
      expect(
        workerRequestSchema.safeParse({ op: "insert", table, values: { produto: "Teste" } })
          .success,
      ).toBe(table === "postagens");
    }
  });
  it("supports eq, neq and is while rejecting unfiltered updates and query injection", () => {
    expect(
      workerRequestSchema.safeParse({
        op: "select",
        table: "produtos",
        filters: {
          status: "eq.queued",
          final_path: "neq.",
          automatic_posting: "is.true",
          other: "is.false",
          empty: "is.null",
        },
        order: "created_at.asc",
        columns: "id,user_id",
        limit: 10,
      }).success,
    ).toBe(true);
    for (const filters of [{ id: "in.(X,Y)" }, { id: "is.unknown" }, { "or=(id": "eq.X" }]) {
      expect(
        workerRequestSchema.safeParse({ op: "select", table: "produtos", filters }).success,
      ).toBe(false);
    }
    expect(
      workerRequestSchema.safeParse({
        op: "update",
        table: "produtos",
        filters: {},
        values: { pipeline: "Postado" },
      }).success,
    ).toBe(false);
    expect(
      workerRequestSchema.safeParse({
        op: "select",
        table: "produtos",
        filters: {},
        columns: "*,user_credentials(*)",
      }).success,
    ).toBe(false);
  });
  it("restricts signed uploads to UUID/edits/UUID/file and rejects traversal", () => {
    const id = "12345678-1234-1234-1234-123456789abc";
    expect(
      workerRequestSchema.safeParse({ op: "upload_url", path: `${id}/edits/${id}/final.mp4` })
        .success,
    ).toBe(true);
    for (const path of [
      `${id}/raw.mp4`,
      `${id}/edits/${id}/../final.mp4`,
      `other/edits/${id}/final.mp4`,
    ]) {
      expect(workerRequestSchema.safeParse({ op: "upload_url", path }).success).toBe(false);
    }
    expect(
      workerRequestSchema.safeParse({ op: "download_url", path: `${id}/raw.mp4` }).success,
    ).toBe(true);
    expect(
      workerRequestSchema.safeParse({ op: "download_url", path: `${id}/../secret` }).success,
    ).toBe(false);
  });
  it("ANDs claim filters into a single update and returns the claimed rows", async () => {
    const query = { eq: vi.fn(), neq: vi.fn(), is: vi.fn(), select: vi.fn() };
    query.eq.mockReturnValue(query);
    query.neq.mockReturnValue(query);
    query.is.mockReturnValue(query);
    query.select.mockResolvedValue({ data: [{ id: "X", status: "processing" }], error: null });
    const update = vi.fn().mockReturnValue(query);
    const from = vi.fn().mockReturnValue({ update });
    const admin = { from } as unknown as SupabaseClient<Database>;
    const input = workerRequestSchema.parse({
      op: "update",
      table: "edit_jobs",
      filters: { id: "eq.X", status: "eq.queued" },
      values: { status: "processing" },
    });
    expect(await executeWorkerOperation(input, admin)).toEqual([{ id: "X", status: "processing" }]);
    expect(update).toHaveBeenCalledOnce();
    expect(query.eq.mock.calls).toEqual([
      ["id", "X"],
      ["status", "queued"],
    ]);
  });
  it("signs downloads for one hour and uploads with upsert enabled", async () => {
    const id = "12345678-1234-1234-1234-123456789abc";
    const path = `${id}/edits/${id}/final.mp4`;
    const createSignedUrl = vi
      .fn()
      .mockResolvedValue({ data: { signedUrl: "https://example.test/download" }, error: null });
    const createSignedUploadUrl = vi
      .fn()
      .mockResolvedValue({
        data: { signedUrl: "https://example.test/upload", token: "unit-test-upload-token" },
        error: null,
      });
    const from = vi.fn().mockReturnValue({ createSignedUrl, createSignedUploadUrl });
    const admin = { storage: { from } } as unknown as SupabaseClient<Database>;
    expect(
      await executeWorkerOperation(workerRequestSchema.parse({ op: "download_url", path }), admin),
    ).toEqual({ url: "https://example.test/download" });
    expect(createSignedUrl).toHaveBeenCalledWith(path, 3600);
    await executeWorkerOperation(workerRequestSchema.parse({ op: "upload_url", path }), admin);
    expect(createSignedUploadUrl).toHaveBeenCalledWith(path, { upsert: true });
    expect(from).toHaveBeenCalledWith("affiliate-media");
  });
});

describe("worker narration", () => {
  const product = {
    nome: "Vestido leve",
    palavra: "VESTIDO",
    categoria: "Moda",
    beneficios: "Caimento solto",
  };
  const text =
    "Esse vestido mudou meu look. Amiga, olha esse vestido leve, com caimento solto e uma modelagem que fica linda no corpo. [impressed] Ele combina com suas peças favoritas e deixa o visual confortável, sem complicar a escolha do look. Comenta VESTIDO que eu te mando o link no direct!";
  const body = {
    op: "narration",
    product_id: "12345678-1234-1234-1234-123456789abc",
    frames: [btoa("\xff\xd8\xff\x00\xff\xd9")],
    hook: "Esse vestido mudou meu look.",
  };
  const request = (token = "test-only-worker-token") =>
    new Request("https://app.test/api/public/worker", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  function setup(data: typeof product | null = product) {
    vi.stubEnv("WORKER_SECRET", "test-only-worker-token");
    const readEq = vi
      .fn()
      .mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) });
    const select = vi.fn().mockReturnValue({ eq: readEq });
    const saved = {
      select: vi
        .fn()
        .mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: { id: body.product_id }, error: null }),
        }),
    };
    const writeEq = vi.fn().mockReturnValue(saved);
    const update = vi.fn().mockReturnValue({ eq: writeEq });
    mockFrom.mockReturnValue({ select, update });
    mockNarration.mockResolvedValue({ text });
    return { select, update, writeEq };
  }
  it("requires the worker secret before reading products or generating narration", async () => {
    setup();
    expect((await handleWorkerRequest(request("wrong"))).status).toBe(401);
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockNarration).not.toHaveBeenCalled();
  });
  it("returns one cleaned narration and persists only roteiro on the requested product", async () => {
    const { select, update, writeEq } = setup();
    mockNarration.mockResolvedValue({ text: `**“${text}”**` });
    const response = await handleWorkerRequest(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text });
    expect(select).toHaveBeenCalledWith(
      "nome,categoria,beneficios,palavra,subcategoria,hook_text,falar_preco,preco",
    );
    expect(mockNarration).toHaveBeenCalledWith(
      product,
      body.frames,
      body.hook,
      expect.any(Request),
    );
    expect(update).toHaveBeenCalledWith({ roteiro: text });
    expect(writeEq).toHaveBeenCalledWith("id", body.product_id);
  });
  it("returns 404 for a missing product without generating or saving", async () => {
    const { update } = setup(null);
    expect((await handleWorkerRequest(request())).status).toBe(404);
    expect(mockNarration).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
  it("returns 502 on AI failure or invalid narration without overwriting roteiro", async () => {
    const { update } = setup();
    mockNarration.mockRejectedValue(new Error("AI failed"));
    const failed = await handleWorkerRequest(request());
    expect(failed.status).toBe(502);
    expect(await failed.json()).toHaveProperty("error");
    mockNarration.mockResolvedValue({ text: "Too short." });
    expect((await handleWorkerRequest(request())).status).toBe(502);
    mockNarration.mockResolvedValue({
      text: text.replace(body.hook, "Achei o vestido mais lindo da Shopee!"),
    });
    expect((await handleWorkerRequest(request())).status).toBe(502);
    expect(update).not.toHaveBeenCalled();
  });
  it("preserves terminal AI access denials and never saves a script", async () => {
    const { update } = setup();
    mockNarration.mockRejectedValue(Object.assign(new Error("denied"), { statusCode: 403 }));
    expect((await handleWorkerRequest(request())).status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });
  it("accepts four maximum-size frames above the ordinary 1 MB body limit", async () => {
    setup();
    const bytes = new Uint8Array(400 * 1024);
    bytes.set([255, 216, 255]);
    bytes.set([255, 217], bytes.length - 2);
    const frames = Array(4).fill(Buffer.from(bytes).toString("base64"));
    const response = await handleWorkerRequest(
      new Request("https://app.test/api/public/worker", {
        method: "POST",
        headers: {
          Authorization: "Bearer test-only-worker-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...body, frames }),
      }),
    );
    expect(response.status).toBe(200);
  });
});

describe("worker identification and client hook", () => {
  const id = "12345678-1234-1234-1234-123456789abc";
  const frames = [btoa("\xff\xd8\xff\x00\xff\xd9")];
  const result = {
    nome: "Blusa branca",
    categoria: "Moda feminina",
    subcategoria: "Blusa",
    hashtags: ["#blusa", "#modafeminina", "#look", "#shopee", "#achadinhos"],
  };
  function request(body: unknown, token = "test-only-worker-token") {
    return new Request("https://app.test/api/public/worker", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  it("authenticates identify and returns values saved by the atomic edit-preserving function", async () => {
    vi.stubEnv("WORKER_SECRET", "test-only-worker-token");
    expect(
      (await handleWorkerRequest(request({ op: "identify", product_id: id, frames }, "wrong")))
        .status,
    ).toBe(401);
    expect(mockIdentify).not.toHaveBeenCalled();
    mockFrom.mockReturnValue({
      select: vi
        .fn()
        .mockReturnValue({
          eq: vi
            .fn()
            .mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { id }, error: null }),
            }),
        }),
    });
    mockIdentify.mockResolvedValue(result);
    const saved = { ...result, nome: "Nome editado pela cliente" };
    mockRpc.mockResolvedValue({ data: saved, error: null });
    const response = await handleWorkerRequest(request({ op: "identify", product_id: id, frames }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(saved);
    expect(mockRpc).toHaveBeenCalledWith("apply_product_identification", {
      _id: id,
      _nome: result.nome,
      _categoria: result.categoria,
      _subcategoria: result.subcategoria,
      _hashtags: result.hashtags,
    });
    mockIdentify.mockRejectedValue(new Error("failure"));
    expect(
      (await handleWorkerRequest(request({ op: "identify", product_id: id, frames }))).status,
    ).toBe(502);
  });
  it("cleans the client hook instead of calling headline AI", async () => {
    vi.stubEnv("WORKER_SECRET", "test-only-worker-token");
    mockFrom.mockReturnValue({
      select: vi
        .fn()
        .mockReturnValue({
          eq: vi
            .fn()
            .mockReturnValue({
              maybeSingle: vi
                .fn()
                .mockResolvedValue({
                  data: { nome: "Blusa", hook_text: "**“Achei a blusa mais linda da Shopee!”**" },
                  error: null,
                }),
            }),
        }),
    });
    const response = await handleWorkerRequest(request({ op: "headline", product_id: id, frames }));
    expect(await response.json()).toEqual({
      text: "Achei a blusa mais linda da Shopee!",
      emojis: "✨",
    });
    expect(mockHeadline).not.toHaveBeenCalled();
  });
  it("returns hashtags as an array and allows all new worker-select columns", async () => {
    const columns = "legenda_video,falar_preco,preco,hook_text,subcategoria,hashtags";
    const select = vi
      .fn()
      .mockReturnValue({
        limit: vi.fn().mockResolvedValue({ data: [{ hashtags: result.hashtags }], error: null }),
      });
    const admin = {
      from: vi.fn().mockReturnValue({ select }),
    } as unknown as SupabaseClient<Database>;
    const value = await executeWorkerOperation(
      workerRequestSchema.parse({ op: "select", table: "produtos", filters: {}, columns }),
      admin,
    );
    expect(value).toEqual([{ hashtags: result.hashtags }]);
    expect(select).toHaveBeenCalledWith(
      "legenda_video,falar_preco,preco,hook_text,subcategoria,hashtags:hashtags_list",
    );
  });
});
