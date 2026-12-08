// Planos pagos (Kiwify, ou Mercado Pago em contas antigas) valem até o fim do período pago.
const PAID_SOURCES = ["kiwify", "mercadopago"];
export function subscriptionUnlocked(sub: { status: string; trial_ends_at: string; sem_limite?: boolean; current_period_end?: string | null; billing_source?: string } | null, now = new Date()) {
  if (!sub) return false;
  if (sub.sem_limite) return true;
  if (sub.status === "trial" || sub.status === "trialing") return new Date(sub.trial_ends_at) > now;
  if (sub.status === "active") return !PAID_SOURCES.includes(sub.billing_source ?? "") || (!!sub.current_period_end && new Date(sub.current_period_end) > now);
  return ["past_due", "canceled", "cancelled"].includes(sub.status) && !!sub.current_period_end && new Date(sub.current_period_end) > now;
}
