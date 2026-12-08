// Regras puras da Kiwify (sem segredo e sem banco), testadas em src/test/kiwify.test.ts.
export type PlanName = "Básico" | "Pro" | "Max" | "Studio";
export type KiwifyAction = "active" | "trial" | "past_due" | "canceled" | "revoked" | "ignore";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());

const EVENTS: Record<string, KiwifyAction> = {
  order_approved: "active",
  compra_aprovada: "active",
  subscription_renewed: "active",
  subscription_trial_started: "trial",
  subscription_late: "past_due",
  subscription_canceled: "canceled",
  subscription_trial_canceled: "revoked",
  order_refunded: "revoked",
  compra_reembolsada: "revoked",
  chargeback: "revoked",
};
const STATUS: Record<string, KiwifyAction> = {
  paid: "active",
  approved: "active",
  refunded: "revoked",
  chargedback: "revoked",
  chargeback: "revoked",
};

export interface KiwifyEvent {
  event: string;
  action: KiwifyAction;
  email: string;
  name: string;
  orderId: string;
  subscriptionId: string;
  productId: string;
  productName: string;
  planId: string;
  planName: string;
  frequency: string;
  nextPayment: string;
  eventAt: string;
}

export function parseKiwifyEvent(body: unknown): KiwifyEvent {
  let b = obj(body);
  if (b["order"] && !b["order_id"]) b = obj(b["order"]);
  const customer = obj(b["Customer"] ?? b["customer"]);
  const product = obj(b["Product"] ?? b["product"]);
  const sub = obj(b["Subscription"] ?? b["subscription"]);
  const plan = obj(sub["plan"]);
  const event = str(b["webhook_event_type"]).toLowerCase();
  const status = str(b["order_status"]).toLowerCase();
  const action = event ? (EVENTS[event] ?? "ignore") : (STATUS[status] ?? "ignore");
  return {
    event: event || (status ? `status:${status}` : ""),
    action,
    email: str(customer["email"]).toLowerCase(),
    name: str(customer["full_name"] ?? customer["name"]),
    orderId: str(b["order_id"] ?? b["id"]),
    subscriptionId: str(b["subscription_id"] ?? sub["id"]),
    productId: str(product["product_id"] ?? product["id"]),
    productName: str(product["product_name"] ?? product["name"]),
    planId: str(plan["id"]),
    planName: str(plan["name"]),
    frequency: str(plan["frequency"]).toLowerCase(),
    nextPayment: str(sub["next_payment"] ?? sub["charges_next_payment"]),
    eventAt: str(b["updated_at"] ?? b["approved_date"] ?? b["created_at"]),
  };
}

/**
 * KIWIFY_PLANOS liga cada produto ou plano da Kiwify a um plano do app:
 *   "<id do produto ou do plano>=Pro:1,<outro id>=Max:12"   (o número é a duração em meses)
 * Sem configuração, o plano é reconhecido pelo nome (Básico, Pro, Max, Studio; Mensal, Semestral, Anual).
 */
export function parsePlanMap(raw: string | undefined) {
  const map = new Map<string, { plan: PlanName; months: number }>();
  for (const part of (raw ?? "").split(",")) {
    const [id, value] = part.split("=").map((s) => s?.trim() ?? "");
    if (!id || !value) continue;
    const [name, months] = value.split(":");
    const plan = planFromName(name ?? "");
    if (plan) map.set(id, { plan, months: Math.max(1, Number(months) || 1) });
  }
  return map;
}

export function planFromName(text: string): PlanName | null {
  const t = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/\bstudio\b/.test(t)) return "Studio";
  if (/\bmax\b/.test(t)) return "Max";
  if (/\bpro\b/.test(t)) return "Pro";
  if (/\bbasic[oa]?\b/.test(t)) return "Básico";
  return null;
}

export function monthsFromText(frequency: string, text: string) {
  const t = `${frequency} ${text}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/annual|yearly|anual|12 meses/.test(t)) return 12;
  if (/semiannual|semester|semestral|6 meses/.test(t)) return 6;
  if (/quarterly|trimestral|3 meses/.test(t)) return 3;
  return 1;
}

export function resolvePlan(ev: KiwifyEvent, map: ReturnType<typeof parsePlanMap>) {
  const configured = map.get(ev.planId) ?? map.get(ev.productId);
  if (configured) return configured;
  if (map.size) return null; // com mapa configurado, produto desconhecido não libera nada
  const plan = planFromName(`${ev.planName} ${ev.productName}`);
  return plan ? { plan, months: monthsFromText(ev.frequency, `${ev.planName} ${ev.productName}`) } : null;
}

const DAY = 24 * 3600 * 1000;
/** Estado final da assinatura no app para um evento já verificado. */
export function accessFor(
  ev: KiwifyEvent,
  months: number,
  current: { current_period_end: string | null } | null,
  now = new Date(),
) {
  const next = ev.nextPayment ? new Date(ev.nextPayment) : null;
  const nextOk = next && !Number.isNaN(next.getTime()) && next > now ? next : null;
  const plusMonths = new Date(now);
  plusMonths.setMonth(plusMonths.getMonth() + months);
  const kept = current?.current_period_end ? new Date(current.current_period_end) : null;
  switch (ev.action) {
    case "active": {
      // 1 dia de folga para a renovação da Kiwify chegar antes de bloquear
      const end = new Date((nextOk ?? plusMonths).getTime() + DAY);
      return { status: "active" as const, trial_ends_at: null, current_period_end: end.toISOString() };
    }
    case "trial": {
      const end = nextOk ?? new Date(now.getTime() + 3 * DAY);
      return { status: "trial" as const, trial_ends_at: end.toISOString(), current_period_end: end.toISOString() };
    }
    case "past_due":
      return { status: "past_due" as const, trial_ends_at: null, current_period_end: (kept ?? now).toISOString() };
    case "canceled":
      // cancelou a renovação: usa até o fim do período já pago
      return { status: "canceled" as const, trial_ends_at: null, current_period_end: (kept ?? now).toISOString() };
    case "revoked":
      return { status: "canceled" as const, trial_ends_at: now.toISOString(), current_period_end: now.toISOString() };
    default:
      return null;
  }
}
