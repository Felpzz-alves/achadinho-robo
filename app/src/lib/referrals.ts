import { z } from "zod";
import { PLAN_CATALOG } from "./plans";
export const REFERRAL_STORAGE_KEY = "central-referral";
export function captureReferral() {
  const code = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
  if (code && /^[A-Z0-9]{10}$/.test(code)) {
    try { window.localStorage.setItem(REFERRAL_STORAGE_KEY, code); } catch { /* Storage may be unavailable. */ }
  }
}
export function savedReferral() {
  try { return window.localStorage.getItem(REFERRAL_STORAGE_KEY) || ""; } catch { return ""; }
}
export const referralDashboardSchema = z.object({
  code: z.string(),
  rows: z.array(z.object({ nome: z.string(), plano: z.string().nullable(), status: z.enum(["Teste grátis", "Ativo", "Cancelado"]), data: z.string() })),
});
export function referralCommission(rows: z.infer<typeof referralDashboardSchema>["rows"]) {
  const prices: Record<string, number> = Object.fromEntries(PLAN_CATALOG.map((p) => [p.name, p.price]));
  return Math.round(rows.reduce((sum, row) => sum + (row.status === "Ativo" ? (prices[row.plano ?? ""] ?? 0) * 0.25 : 0), 0) * 100) / 100;
}