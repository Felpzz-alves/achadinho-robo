import { addDays, brl, computeResult, spNow, sumByDate } from "./logic";
import type { State } from "./store";

export type Alert = { level: "red" | "yellow"; text: string; campaignId: string };

export function campaignResults(s: State, today: string) {
  return s.campaigns.map((c) => ({ c, r: computeResult(c.subId, s.spend, s.conversions, today) }));
}

export function buildAlerts(s: State): Alert[] {
  const today = spNow().date;
  const out: Alert[] = [];
  for (const { c, r } of campaignResults(s, today)) {
    if (c.status !== "Ativa") continue;
    if (r.status === "pausar") out.push({ level: "red", campaignId: c.id, text: `${c.produto}: ${r.dias} dias, comissão ${brl(r.comissao)} < gasto ${brl(r.gasto)}. Recomendo pausar.` });
    if (r.status === "atencao") out.push({ level: "yellow", campaignId: c.id, text: `${c.produto}: dia 2 com comissão ${brl(r.comissao)} abaixo do gasto ${brl(r.gasto)}.` });
    const hoje = s.spend.filter((e) => e.data === today && e.subId.toLowerCase() === c.subId.toLowerCase()).reduce((a, e) => a + e.valor, 0);
    if (hoje > c.orcamento) out.push({ level: "yellow", campaignId: c.id, text: `${c.produto}: gasto de hoje ${brl(hoje)} passou do orçamento ${brl(c.orcamento)}.` });
  }
  return out;
}

export function yesterdayTotals(s: State) {
  const y = addDays(spNow().date, -1);
  const gasto = sumByDate(s.spend, y, (e) => e.valor);
  const comissao = sumByDate(s.conversions, y, (e) => e.comissao);
  return { y, gasto, comissao, lucro: comissao - gasto };
}
