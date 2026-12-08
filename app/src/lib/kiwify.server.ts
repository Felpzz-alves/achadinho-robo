import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { accessFor, parseKiwifyEvent, parsePlanMap, resolvePlan } from "./kiwify";

/** Tokens aceitos (lista separada por vírgula: permite um webhook de teste e um de produção). */
function tokens() {
  return (process.env["KIWIFY_WEBHOOK_TOKEN"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

/** A Kiwify chama a URL com ?signature=<HMAC-SHA1 do corpo usando o token do webhook>. */
export function validKiwifySignature(rawBody: string, signature: string | null, accepted = tokens()) {
  const sig = (signature ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(sig)) return false;
  const bodies = [rawBody];
  try { bodies.push(JSON.stringify(JSON.parse(rawBody))); } catch { /* corpo inválido: só o bruto */ }
  for (const token of accepted)
    for (const body of bodies) {
      const digest = createHmac("sha1", token).update(body).digest("hex");
      if (timingSafeEqual(Buffer.from(digest), Buffer.from(sig))) return true;
    }
  return false;
}

function siteUrl() {
  return (process.env["SITE_URL"] ?? "").trim().replace(/\/+$/, "");
}

export async function handleKiwifyWebhook(request: Request): Promise<Response> {
  const reply = (text: string, status = 200) => new Response(text, { status, headers: { "Cache-Control": "no-store" } });
  if (!tokens().length) return reply("Kiwify não configurada", 503);
  const raw = await request.text();
  if (raw.length > 65536) return reply("Too large", 413);
  if (!validKiwifySignature(raw, new URL(request.url).searchParams.get("signature"))) return reply("Invalid signature", 401);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return reply("Invalid payload", 400); }

  const ev = parseKiwifyEvent(body);
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const dedupe = `${ev.orderId}:${ev.event}:${createHash("sha256").update(raw).digest("hex").slice(0, 24)}`;
  const resolved = resolvePlan(ev, parsePlanMap(process.env["KIWIFY_PLANOS"]));
  let result = "applied";
  if (!ev.email) result = "ignored:no-email";
  else if (ev.action === "ignore") result = "ignored:event";
  else if (!resolved) result = "ignored:product";

  const logged = await db.from("kiwify_events").insert({
    dedupe_key: dedupe, event: ev.event, order_id: ev.orderId, email: ev.email,
    plan: resolved?.plan ?? "", result: "received",
  });
  if (logged.error) {
    if (logged.error.code !== "23505") return reply("Erro ao registrar", 500);
    const prev = await db.from("kiwify_events").select("result").eq("dedupe_key", dedupe).maybeSingle();
    if (prev.data && prev.data.result !== "received") return reply("duplicate");
  }
  if (result !== "applied" || !resolved) {
    await db.from("kiwify_events").update({ result }).eq("dedupe_key", dedupe);
    return reply(result);
  }

  const current = await db.from("kiwify_access").select("current_period_end").eq("email", ev.email).maybeSingle();
  const access = accessFor(ev, resolved.months, current.data ?? null);
  if (!access) return reply("ignored");
  const eventAt = ev.eventAt && !Number.isNaN(new Date(ev.eventAt).getTime()) ? new Date(ev.eventAt).toISOString() : new Date().toISOString();
  const applied = await db.rpc("apply_kiwify_access", {
    _email: ev.email, _plan: resolved.plan, _status: access.status,
    _trial_ends_at: access.trial_ends_at as string, _period_end: access.current_period_end,
    _subscription_id: ev.subscriptionId, _order_id: ev.orderId, _event_at: eventAt,
  });
  if (applied.error) return reply("Erro ao liberar acesso", 500);

  // Comprador sem conta: manda o convite para criar a senha (o plano entra no cadastro).
  if (!applied.data && (access.status === "active" || access.status === "trial") && process.env["KIWIFY_CONVIDAR"] !== "nao") {
    const redirectTo = siteUrl() ? `${siteUrl()}/reset-password` : undefined;
    const invite = await db.auth.admin.inviteUserByEmail(ev.email, {
      ...(redirectTo ? { redirectTo } : {}),
      data: { nome: ev.name },
    });
    if (invite.error && !/already|registered|exists/i.test(invite.error.message)) {
      console.error("Kiwify: convite não enviado");
    }
  }
  await db.from("kiwify_events").update({ result: `applied:${access.status}` }).eq("dedupe_key", dedupe);
  return reply("ok");
}
