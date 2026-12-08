import { subscriptionUnlocked } from "./subscription-access";
export const BILLING_PERIODS = ["Mensal", "Semestral", "Anual"] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];
export const PLAN_CATALOG = [
  { name: "Básico", price: 79, subtitle: "Seu primeiro passo, bem organizado.", features: ["10 vídeos por semana", "Voz: use sua conta ElevenLabs", "Legendas automáticas", "1 conta Instagram", "Campanhas pelo formulário", "Investigador básico"] },
  { name: "Pro", price: 147, subtitle: "Mais ritmo para crescer com clareza.", features: ["20 vídeos por semana", "Voz: use sua conta ElevenLabs", "Biblioteca de áudios", "Vários arquivos de uma vez (Shopee e Meta)", "Roteiro com IA", "Postagem e campanha automáticas", "Ranking semanal do Investigador", "1 conta Instagram"] },
  { name: "Max", price: 247, subtitle: "Mais volume para sua operação.", features: ["50 vídeos por semana", "Voz profissional incluída", "Biblioteca de áudios", "Vários arquivos de uma vez (Shopee e Meta)", "Tudo do Pro", "Até 3 contas Instagram", "Avaliação de estilo prioritária", "Suporte prioritário"] },
  { name: "Studio", price: 297, subtitle: "Mais capacidade para sua operação.", features: ["100 vídeos por semana", "Voz profissional incluída", "Biblioteca de áudios", "Vários arquivos de uma vez (Shopee e Meta)", "Tudo do Max", "Até 3 contas Instagram", "Avaliação de estilo prioritária", "Suporte prioritário"] },
] as const;
export function canImportMultiple(subscription: { plan: string; sem_limite: boolean } | null) {
  return !!subscription && (subscription.sem_limite || ["Pro", "Max", "Studio"].includes(subscription.plan));
}
export function hasHouseVoice(subscription: { plan: string; status: string; trial_ends_at: string; sem_limite?: boolean; current_period_end?: string | null; billing_source?: string } | null, now = new Date()) {
  return !!subscription && ["Max", "Studio"].includes(subscription.plan) &&
    subscriptionUnlocked(subscription, now);
}
// Semestral 10% off e anual 20% off, com o valor por mês arredondado para reais inteiros.
export function planPrice(monthly: number, period: BillingPeriod, _planName?: string) {
  const months = period === "Semestral" ? 6 : period === "Anual" ? 12 : 1;
  const price = period === "Mensal" ? monthly : Math.round(monthly * (period === "Semestral" ? 0.9 : 0.8));
  return { price, total: price * months, months };
}
