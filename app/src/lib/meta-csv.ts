import { z } from "zod";
import { parseCSV, parseNum } from "./logic";
import { dateSchema } from "./campaign-analysis";

export const metaCsvRowSchema = z.object({
  nome: z.string().trim().min(1).max(250),
  data: dateSchema,
  gasto: z.number().finite().min(0),
  impressoes: z.number().int().min(0),
  alcance: z.number().int().min(0),
  frequencia: z.number().finite().min(0),
  cliques: z.number().int().min(0),
  cliques_link: z.number().int().min(0),
  cpc: z.number().finite().min(0),
  ctr: z.number().finite().min(0),
}).strict();
export type MetaCsvRow = z.infer<typeof metaCsvRowSchema>;
const headerKey = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const campaignNameKey = (name: string) => name.trim().replace(/^ca\s*\|\s*/i, "").replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
function reportDate(value: string) {
  const text = value.trim();
  const br = text.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  const date = br ? `${br[3]}-${br[2]}-${br[1]}` : text;
  const parsed = dateSchema.safeParse(date);
  if (!parsed.success || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) throw new Error("Data inválida no CSV do Meta.");
  return date;
}
export function parseMetaCsv(text: string): MetaCsvRow[] {
  const { headers, rows } = parseCSV(text);
  const keys = headers.map(headerKey);
  const find = (...names: string[]) => keys.findIndex((h) => names.map(headerKey).includes(h));
  const get = (row: string[], ...names: string[]) => row[find(...names)]?.trim() || "";
  if (find("Nome da campanha", "Campaign name") < 0) throw new Error("CSV do Meta: falta Nome da campanha.");
  if (!keys.some((h) => /^(valorusado|amountspent|valor gasto)/.test(h))) throw new Error("CSV do Meta: falta Valor usado.");
  const english = keys.includes("campaignname") && !keys.includes("nomedacampanha");
  const num = (value: string, integer = false) => {
    const raw = value.replace(/BRL|R\$|\$|%|\s/gi, "");
    if (!raw || raw === "—" || raw === "-" || raw.toLowerCase() === "n/a") return 0;
    const clean = integer ? raw.replace(/[.,]/g, "") : english && (raw.includes(".") || /^\d{1,3}(?:,\d{3})+$/.test(raw)) ? raw.replace(/,/g, "") : raw;
    if (!/^[+-]?\d+(?:[.,]\d+)*$/.test(clean)) throw new Error("Número inválido no CSV do Meta.");
    return parseNum(clean);
  };
  const parsed = rows.filter((row) => get(row, "Nome da campanha", "Campaign name")).map((row, index) => {
    try {
      const day = get(row, "Dia", "Day");
      const start = get(row, "Início dos relatórios", "Reporting starts", "Início do relatório");
      const end = get(row, "Término dos relatórios", "Fim dos relatórios", "Reporting ends", "Fim do relatório");
      // A period total belongs to its final day; equal start/end is a daily export.
      const data = reportDate(day || end || start);
      const spendIndex = keys.findIndex((h) => h.startsWith("valorusado") || h.startsWith("amountspent") || h.startsWith("valorgasto"));
      const cpcIndex = keys.findIndex((h) => h.startsWith("cpc"));
      const ctrIndex = keys.findIndex((h) => h.startsWith("ctr"));
      return metaCsvRowSchema.parse({
        nome: get(row, "Nome da campanha", "Campaign name"), data,
        gasto: num(row[spendIndex] || ""),
        impressoes: num(get(row, "Impressões", "Impressions"), true),
        alcance: num(get(row, "Alcance", "Reach"), true),
        frequencia: num(get(row, "Frequência", "Frequency")),
        cliques: num(get(row, "Cliques (todos)", "Clicks (all)"), true),
        cliques_link: num(get(row, "Cliques no link", "Link clicks"), true),
        cpc: num(row[cpcIndex] || ""), ctr: num(row[ctrIndex] || ""),
      });
    } catch (e) { throw new Error(`Linha ${index + 2}: ${e instanceof Error ? e.message : "Dados inválidos"}`); }
  });
  return [...new Map(parsed.map((row) => [`${campaignNameKey(row.nome)}|${row.data}`, row])).values()];
}
export function metaCsvPeriod(text: string, parsed: MetaCsvRow[]) {
  const { headers, rows } = parseCSV(text);
  const keys = headers.map(headerKey);
  const startIndex = keys.findIndex((h) => ["iniciodosrelatorios", "iniciodorelatorio", "reportingstarts"].includes(h));
  const endIndex = keys.findIndex((h) => ["terminodosrelatorios", "fimdosrelatorios", "fimdorelatorio", "reportingends"].includes(h));
  const dates = [...parsed.map((row) => row.data), ...rows.flatMap((row) => [row[startIndex], row[endIndex]].filter((v): v is string => !!v?.trim()).map(reportDate))].sort();
  return { start: dates[0], end: dates.at(-1) };
}