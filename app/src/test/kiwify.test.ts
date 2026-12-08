import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { accessFor, parseKiwifyEvent, parsePlanMap, planFromName, resolvePlan } from "@/lib/kiwify";
import { validKiwifySignature } from "@/lib/kiwify.server";

const now = new Date("2026-12-08T12:00:00Z");
const base = {
  webhook_event_type: "order_approved", order_id: "o1", order_status: "paid",
  Customer: { email: "Cliente@Email.com", full_name: "Cliente" },
  Product: { product_id: "p1", product_name: "Central de Achadinhos" },
  Subscription: { id: "s1", next_payment: "2027-01-08T12:00:00Z", plan: { id: "pl1", name: "Pro Mensal", frequency: "monthly" } },
};

describe("Kiwify", () => {
  it("lê o comprador, o plano e o evento", () => {
    const ev = parseKiwifyEvent(base);
    expect(ev).toMatchObject({ action: "active", email: "cliente@email.com", planId: "pl1", subscriptionId: "s1" });
    expect(resolvePlan(ev, new Map())).toEqual({ plan: "Pro", months: 1 });
  });
  it("usa o mapa KIWIFY_PLANOS e recusa produto fora dele", () => {
    const map = parsePlanMap("pl1=Studio:12, outro=Max:1");
    expect(resolvePlan(parseKiwifyEvent(base), map)).toEqual({ plan: "Studio", months: 12 });
    const other = parseKiwifyEvent({ ...base, Subscription: { plan: { id: "x" } }, Product: { product_id: "y" } });
    expect(resolvePlan(other, map)).toBeNull();
  });
  it("reconhece os nomes dos planos", () => {
    expect(planFromName("Plano Básico Anual")).toBe("Básico");
    expect(planFromName("MAX semestral")).toBe("Max");
    expect(planFromName("Studio")).toBe("Studio");
    expect(planFromName("Kit grátis")).toBeNull();
  });
  it("libera até a próxima cobrança com 1 dia de folga", () => {
    const a = accessFor(parseKiwifyEvent(base), 1, null, now);
    expect(a).toEqual({ status: "active", trial_ends_at: null, current_period_end: "2027-01-09T12:00:00.000Z" });
  });
  it("cancelamento mantém o período pago; reembolso corta na hora", () => {
    const kept = { current_period_end: "2026-12-20T00:00:00.000Z" };
    expect(accessFor(parseKiwifyEvent({ ...base, webhook_event_type: "subscription_canceled" }), 1, kept, now))
      .toMatchObject({ status: "canceled", current_period_end: kept.current_period_end });
    expect(accessFor(parseKiwifyEvent({ ...base, webhook_event_type: "order_refunded" }), 1, kept, now))
      .toMatchObject({ status: "canceled", current_period_end: now.toISOString() });
    expect(accessFor(parseKiwifyEvent({ ...base, webhook_event_type: "chargeback" }), 1, kept, now)?.status).toBe("canceled");
  });
  it("ignora boleto e pix gerados", () => {
    expect(parseKiwifyEvent({ ...base, webhook_event_type: "pix_gerado" }).action).toBe("ignore");
  });
  it("confere a assinatura HMAC-SHA1 do webhook", () => {
    const raw = JSON.stringify(base);
    const sig = createHmac("sha1", "tok").update(raw).digest("hex");
    expect(validKiwifySignature(raw, sig, ["tok"])).toBe(true);
    expect(validKiwifySignature(raw, sig, ["outro"])).toBe(false);
    expect(validKiwifySignature(raw, null, ["tok"])).toBe(false);
  });
});
