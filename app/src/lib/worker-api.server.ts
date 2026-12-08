import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { cleanScriptVariations, jpegFrameSchema, narrationHookSchema } from "./editing-text";
import { identificationSchema } from "./product-taxonomy";
import { dateSchema, campaignSubIdSchema } from "./campaign-analysis";

const campaignInsertValues = z.object({
  user_id: z.string().uuid(),
  nome: z.string().max(250).optional(),
  sub_id: campaignSubIdSchema.optional(),
  sub_id_origem: z.enum(["", "auto", "manual"]).optional(),
  platform_campaign_id: z.string().trim().min(1).max(250),
  link_url: z.string().max(2000).optional(),
  status: z.enum(["ativa", "pausada"]).default("pausada"),
  ativada_em: z.string().max(100).optional(),
  orcamento_diario: z.number().finite().min(0).optional(),
}).strict();

const metricValues = z
  .object({
    campanha_id: z.string().uuid(),
    user_id: z.string().uuid(),
    data: dateSchema,
    gasto: z.number().finite().min(0).default(0),
    impressoes: z.number().int().min(0).default(0),
    alcance: z.number().int().min(0).default(0),
    frequencia: z.number().finite().min(0).default(0),
    cliques: z.number().int().min(0).default(0),
    cliques_link: z.number().int().min(0).default(0),
    comissao: z.number().finite().default(0),
    pedidos: z.number().int().min(0).default(0),
  })
  .strict();

const identifier = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/)
  .max(63);
const filters = z
  .record(identifier, z.string().max(5000))
  .refine((value) => Object.keys(value).length <= 50, "Too many filters")
  .superRefine((value, ctx) => {
    for (const expression of Object.values(value)) {
      if (!/^(eq|neq)\.[\s\S]*$/.test(expression) && !/^is\.(true|false|null)$/.test(expression)) {
        ctx.addIssue({ code: "custom", message: "Unsupported filter" });
      }
    }
  });
const values = z
  .record(
    identifier,
    z.union([
      z.string().max(100000),
      z.number().finite(),
      z.boolean(),
      z.array(z.string().max(100)).max(5),
      z.null(),
    ]),
  )
  .refine(
    (value) => Object.keys(value).length > 0 && Object.keys(value).length <= 100,
    "Invalid values",
  );
const uuidPart = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const downloadPath = z
  .string()
  .max(1024)
  .regex(new RegExp(`^${uuidPart}/[a-zA-Z0-9_./ -]+$`))
  .refine(
    (path) => !path.split("/").some((part) => !part || part === "." || part === ".."),
    "Invalid path",
  );
const uploadPath = z
  .string()
  .max(1024)
  .regex(new RegExp(`^${uuidPart}/edits/${uuidPart}/[a-zA-Z0-9_][a-zA-Z0-9_. -]*$`))
  .refine((path) => !path.endsWith("/.") && !path.endsWith("/.."), "Invalid path");

export const workerRequestSchema = z.discriminatedUnion("op", [
  z
    .object({ op: z.literal("shopee_conversions"), user_id: z.string().uuid(), date: dateSchema })
    .strict(),
  z
    .object({
      op: z.literal("upsert"),
      table: z.literal("campanha_metricas"),
      values: z.union([metricValues, z.array(metricValues).min(1).max(500)]),
      on_conflict: z.literal("campanha_id,data"),
    })
    .strict(),
  z
    .object({
      op: z.literal("identify"),
      product_id: z.string().uuid(),
      frames: z.array(jpegFrameSchema).min(1).max(4),
    })
    .strict(),
  z
    .object({
      op: z.literal("headline"),
      product_id: z.string().uuid(),
      frames: z.array(jpegFrameSchema).min(1).max(4),
    })
    .strict(),
  z
    .object({
      op: z.literal("narration"),
      product_id: z.string().uuid(),
      frames: z.array(jpegFrameSchema).min(1).max(4),
      hook: narrationHookSchema.optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal("select"),
      table: z.enum([
        "produtos",
        "edit_jobs",
        "profiles",
        "configuracoes",
        "campanhas",
        "campanha_metricas",
      ]),
      filters,
      order: z
        .string()
        .regex(/^[a-z][a-z0-9_]*\.(asc|desc)$/)
        .max(70)
        .optional(),
      limit: z.number().int().min(1).max(1000).optional(),
      columns: z
        .string()
        .regex(/^(\*|[a-z][a-z0-9_]*(,[a-z][a-z0-9_]*)*)$/)
        .max(2000)
        .optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal("update"),
      table: z.enum(["produtos", "edit_jobs", "campanhas", "campanha_metricas"]),
      filters: filters.refine((value) => Object.keys(value).length > 0, "Updates require filters"),
      values,
    })
    .strict(),
  z.object({
    op: z.literal("insert"),
    table: z.enum(["postagens", "campanhas"]),
    values,
  }).strict(),
  z.object({ op: z.literal("download_url"), path: downloadPath }).strict(),
  z.object({ op: z.literal("upload_url"), path: uploadPath }).strict(),
  z.object({ op: z.literal("elevenlabs_key"), user_id: z.string().uuid() }).strict(),
]).superRefine((body, ctx) => {
  if (body.op === "insert" && body.table === "campanhas") {
    const parsed = campaignInsertValues.safeParse(body.values);
    if (!parsed.success) ctx.addIssue({ code: "custom", message: "Invalid campaign values", path: ["values"] });
  }
});

// Hash both operands to equal-sized buffers before timingSafeEqual. Neither the
// supplied token nor the configured secret (or their hashes) is ever logged.
export async function workerAuthorized(authorization: string | null, secret: string | undefined) {
  if (!secret || !authorization?.startsWith("Bearer ")) return false;
  const encoder = new TextEncoder();
  const [expected, supplied] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(secret)),
    crypto.subtle.digest("SHA-256", encoder.encode(authorization.slice(7))),
  ]);
  return timingSafeEqual(new Uint8Array(expected), new Uint8Array(supplied));
}

class WorkerError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// This structural interface only exposes the three supported AND filter methods.
function applyFilters<
  T extends {
    eq(column: string, value: string): T;
    neq(column: string, value: string): T;
    is(column: string, value: boolean | null): T;
  },
>(query: T, conditions: Record<string, string>): T {
  for (const [column, expression] of Object.entries(conditions)) {
    const dot = expression.indexOf(".");
    const op = expression.slice(0, dot);
    const value = expression.slice(dot + 1);
    if (op === "eq") query = query.eq(column, value);
    else if (op === "neq") query = query.neq(column, value);
    else query = query.is(column, value === "null" ? null : value === "true");
  }
  return query;
}

function databaseError(error: { code?: string }) {
  if (error.code === "23505") return new WorkerError(409, "Row already exists");
  if (
    error.code?.startsWith("22") ||
    error.code?.startsWith("23") ||
    error.code?.startsWith("PGRST") ||
    error.code === "42703"
  ) {
    return new WorkerError(400, "Invalid table columns, filters or values");
  }
  return new WorkerError(500, "Worker database operation failed");
}

export async function executeWorkerOperation(
  body: z.infer<typeof workerRequestSchema>,
  admin: SupabaseClient<Database>,
  request?: Request,
) {
  if (body.op === "shopee_conversions") {
    const { shopeeConversions, ConversionError } = await import("./shopee-conversions.server");
    try {
      return await shopeeConversions(admin, body.user_id, body.date);
    } catch (error) {
      throw new WorkerError(
        error instanceof ConversionError ? error.status : 500,
        error instanceof ConversionError
          ? error.message
          : "Não foi possível consultar as conversões Shopee.",
      );
    }
  }
  if (body.op === "upsert") {
    const rows = Array.isArray(body.values) ? body.values : [body.values];
    const { data: campaigns, error: lookupError } = await admin
      .from("campanhas")
      .select("id,user_id")
      .in("id", [...new Set(rows.map((r) => r.campanha_id))]);
    if (lookupError) throw databaseError(lookupError);
    if (
      rows.some((r) => !campaigns?.some((c) => c.id === r.campanha_id && c.user_id === r.user_id))
    )
      throw new WorkerError(400, "Campaign metrics owner mismatch");
    const unique = [...new Map(rows.map((r) => [`${r.campanha_id}|${r.data}`, r])).values()];
    const { data, error } = await admin
      .from("campanha_metricas")
      .upsert(unique.map((row) => ({ ...row, fonte: "api" as const })), { onConflict: body.on_conflict })
      .select();
    if (error) throw databaseError(error);
    return data;
  }
  if (body.op === "identify") {
    const { data: exists, error } = await admin
      .from("produtos")
      .select("id")
      .eq("id", body.product_id)
      .maybeSingle();
    if (error) throw databaseError(error);
    if (!exists) throw new WorkerError(404, "Product not found");
    let identified;
    try {
      const { identifyProduct } = await import("./ai/identify.server");
      identified = identificationSchema.parse(await identifyProduct(body.frames, request));
    } catch (failure) {
      if (request?.signal.aborted) throw new WorkerError(499, "Identification stopped");
      throw new WorkerError(
        failure &&
          typeof failure === "object" &&
          "statusCode" in failure &&
          failure.statusCode === 403
          ? 403
          : 502,
        "Não foi possível gerar o texto agora. Tente de novo.",
      );
    }
    const { data: saved, error: saveError } = await admin.rpc("apply_product_identification", {
      _id: body.product_id,
      _nome: identified.nome,
      _categoria: identified.categoria,
      _subcategoria: identified.subcategoria,
      _hashtags: identified.hashtags,
    });
    if (saveError) throw databaseError(saveError);
    if (!saved) throw new WorkerError(404, "Product not found");
    return saved;
  }
  if (body.op === "headline" || body.op === "narration") {
    const { data, error } = await admin
      .from("produtos")
      .select("nome,categoria,beneficios,palavra,subcategoria,hook_text,falar_preco,preco")
      .eq("id", body.product_id)
      .maybeSingle();
    if (error) throw databaseError(error);
    if (!data) throw new WorkerError(404, "Product not found");
    let result: { text: string };
    try {
      if (body.op === "headline") {
        if (data.hook_text?.trim())
          return { text: narrationHookSchema.parse(data.hook_text), emojis: "✨" };
        const { generateHeadline } = await import("./ai/headline.server");
        return await generateHeadline(data, body.frames, request);
      }
      const { generateNarration } = await import("./ai/narration.server");
      const hook = data.hook_text?.trim() ? narrationHookSchema.parse(data.hook_text) : body.hook;
      const generated = await generateNarration(data, body.frames, hook, request);
      result = {
        text: cleanScriptVariations(generated.text, data, {
          variations: 1,
          ...(hook ? { hook } : {}),
        }),
      };
    } catch (failure) {
      if (request?.signal.aborted) throw new WorkerError(499, "Text generation stopped");
      let message = "Não foi possível gerar o texto agora. Tente de novo.";
      const status =
        failure &&
        typeof failure === "object" &&
        "statusCode" in failure &&
        failure.statusCode === 403
          ? 403
          : 502;
      if (
        failure &&
        typeof failure === "object" &&
        "responseBody" in failure &&
        typeof failure.responseBody === "string"
      ) {
        try {
          const body = z
            .object({
              message: z.string().optional(),
              error: z.object({ message: z.string().optional() }).optional(),
            })
            .parse(JSON.parse(failure.responseBody));
          message = body.message || body.error?.message || message;
        } catch {
          /* Do not expose raw provider errors or request contents. */
        }
      }
      throw new WorkerError(status, message);
    }
    const { data: saved, error: saveError } = await admin
      .from("produtos")
      .update({ roteiro: result.text })
      .eq("id", body.product_id)
      .select("id")
      .maybeSingle();
    if (saveError) throw databaseError(saveError);
    if (!saved) throw new WorkerError(404, "Product not found");
    return result;
  }
  if (body.op === "select") {
    const columns =
      body.table === "produtos" && body.columns && body.columns !== "*"
        ? body.columns
            .split(",")
            .map((c) => (c === "hashtags" ? "hashtags:hashtags_list" : c))
            .join(",")
        : (body.columns ?? "*");
    let query = applyFilters(admin.from(body.table).select(columns), body.filters);
    if (body.order) {
      const [column, direction] = body.order.split(".");
      if (column) query = query.order(column, { ascending: direction === "asc" });
    }
    const { data, error } = await query.limit(body.limit ?? 100);
    if (error) throw databaseError(error);
    if (body.table === "produtos" && (!body.columns || body.columns === "*"))
      return data?.map((row) => {
        const record = row as unknown as Record<string, unknown>;
        return { ...record, hashtags: record["hashtags_list"] ?? [] };
      });
    return data;
  }
  if (body.op === "update") {
    // Request keys/types are checked by PostgREST against the chosen table;
    // this union bridges its runtime schema to the generated optional fields.
    const updates = body.values as Database["public"]["Tables"][
      "produtos" | "edit_jobs" | "campanhas" | "campanha_metricas"]["Update"];
    const { data, error } = await applyFilters(
      admin.from(body.table).update(updates),
      body.filters,
    ).select();
    if (error) throw databaseError(error);
    return data;
  }
  if (body.op === "insert") {
    if (body.table === "campanhas") {
      const parsed = campaignInsertValues.safeParse(body.values);
      if (!parsed.success) throw new WorkerError(400, "Invalid campaign values");
      const { data: existing, error: lookupError } = await admin
        .from("campanhas").select("id")
        .eq("user_id", parsed.data.user_id)
        .eq("platform_campaign_id", parsed.data.platform_campaign_id)
        .limit(1).maybeSingle();
      if (lookupError) throw databaseError(lookupError);
      if (existing) throw new WorkerError(409, "Row already exists");
      const row = parsed.data;
      const { data, error } = await admin.from("campanhas").insert({
        user_id: row.user_id,
        platform_campaign_id: row.platform_campaign_id,
        status: row.status,
        nome: row.nome ?? "",
        sub_id: row.sub_id ?? "",
        sub_id_origem: row.sub_id_origem ?? "",
        link_url: row.link_url ?? "",
        ativada_em: row.ativada_em ?? "",
        orcamento_diario: row.orcamento_diario ?? 25,
      }).select();
      if (error) throw databaseError(error);
      return data;
    }
    const { data, error } = await admin.from("postagens").insert(body.values).select();
    if (error) throw databaseError(error);
    return data;
  }
  if (body.op === "download_url") {
    const { data, error } = await admin.storage
      .from("affiliate-media")
      .createSignedUrl(body.path, 3600);
    if (error) throw new WorkerError(404, "Media file unavailable");
    return { url: data.signedUrl };
  }
  if (body.op === "upload_url") {
    const { data, error } = await admin.storage
      .from("affiliate-media")
      .createSignedUploadUrl(body.path, { upsert: true });
    if (error) throw new WorkerError(500, "Could not create upload URL");
    return { url: data.signedUrl, token: data.token };
  }
  const { voiceCredential } = await import("./voice-credentials.server");
  const data = await voiceCredential(admin, body.user_id);
  if (!data) throw new WorkerError(404, "ElevenLabs key not connected");
  const secret = process.env["USER_CREDENTIAL_ENCRYPTION_SECRET"];
  if (!secret) throw new WorkerError(503, "Credential decryption unavailable");
  const { decryptUserCredential } = await import("./credentials.server");
  return { key: await decryptUserCredential(data.ciphertext, secret) };
}

export async function handleWorkerRequest(request: Request): Promise<Response> {
  const respond = (body: unknown, status = 200) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  try {
    const secret = process.env["WORKER_SECRET"];
    if (!secret) return respond({ error: "Worker API is not configured" }, 503);
    if (!(await workerAuthorized(request.headers.get("Authorization"), secret))) {
      return respond({ error: "Unauthorized" }, 401);
    }
    if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
      return respond({ error: "Content-Type must be application/json" }, 415);
    }
    // Bound input before parsing; stream rather than trusting Content-Length.
    if (!request.body) return respond({ error: "JSON body required" }, 400);
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      length += next.value.byteLength;
      if (length > 3 * 1024 * 1024) {
        await reader.cancel();
        return respond({ error: "Request body too large" }, 413);
      }
      chunks.push(next.value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    let input: unknown;
    try {
      input = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return respond({ error: "Invalid JSON" }, 400);
    }
    const parsed = workerRequestSchema.safeParse(input);
    if (!parsed.success) return respond({ error: "Invalid or forbidden worker operation" }, 400);
    if (!["headline", "narration", "identify"].includes(parsed.data.op) && length > 1024 * 1024)
      return respond({ error: "Request body too large" }, 413);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return respond(await executeWorkerOperation(parsed.data, supabaseAdmin, request));
  } catch (error) {
    // Never echo upstream errors: credential operations can contain secrets.
    return respond(
      { error: error instanceof WorkerError ? error.message : "Worker operation failed" },
      error instanceof WorkerError ? error.status : 500,
    );
  }
}
