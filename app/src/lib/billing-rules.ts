import { BILLING_PERIODS, type BillingPeriod } from "./plans";
export { subscriptionUnlocked } from "./subscription-access";
export type PaymentPeriod = BillingPeriod;
export const PAYMENT_PERIODS = BILLING_PERIODS;

/**
 * KIWIFY_LINKS: link de checkout da Kiwify para cada plano e período, separados por vírgula:
 *   "Básico|Mensal=https://pay.kiwify.com.br/aaa,Pro|Anual=https://pay.kiwify.com.br/bbb"
 */
export function parseCheckoutLinks(raw: string | undefined) {
  const links: Record<string, string> = {};
  for (const part of (raw ?? "").split(",")) {
    const at = part.indexOf("=");
    if (at < 0) continue;
    const key = part.slice(0, at).trim();
    const url = part.slice(at + 1).trim();
    if (/^(Básico|Basico|Pro|Max|Studio)\|(Mensal|Semestral|Anual)$/.test(key) && /^https:\/\/[^\s"'<>]+$/.test(url))
      links[key.replace(/^Basico/, "Básico")] = url;
  }
  return links;
}

/** Link de checkout com o e-mail da conta já preenchido, para a compra cair na conta certa. */
export function checkoutUrl(link: string, email: string) {
  try {
    const url = new URL(link);
    if (email) url.searchParams.set("email", email);
    return url.toString();
  } catch {
    return link;
  }
}
