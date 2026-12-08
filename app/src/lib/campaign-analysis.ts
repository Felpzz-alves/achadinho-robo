import { z } from "zod";
import { parseCSV, parseNum } from "./logic";
import type { Database } from "@/integrations/supabase/types";
export type Sale = Database["public"]["Tables"]["shopee_vendas"]["Row"];
export type SaleInput = Omit<Sale, "id" | "user_id" | "csv_import_id">;
export type ClickInput = Omit<
  Database["public"]["Tables"]["shopee_cliques"]["Row"],
  "id" | "user_id" | "csv_import_id"
>;
export type AdCampaign = Database["public"]["Tables"]["campanhas"]["Row"];
export type Metric = Database["public"]["Tables"]["campanha_metricas"]["Row"];
export const CAMPAIGN_COLUMNS = [
  "gasto",
  "impressoes",
  "alcance",
  "frequencia",
  "cliques",
  "cliques_link",
  "ctr",
  "cpc",
  "cpm",
  "comissao",
  "pedidos",
  "lucro",
  "roi",
] as const;
export type CampaignColumn = (typeof CAMPAIGN_COLUMNS)[number];
export const DEFAULT_CAMPAIGN_COLUMNS: CampaignColumn[] = [
  "gasto",
  "cliques_link",
  "comissao",
  "pedidos",
  "lucro",
  "roi",
];
export const campaignColumnsSchema = z
  .array(z.enum(CAMPAIGN_COLUMNS))
  .max(CAMPAIGN_COLUMNS.length)
  .refine((columns) => new Set(columns).size === columns.length, "Colunas repetidas.");
export const campaignColumnLabels: Record<CampaignColumn, string> = {
  gasto: "Gasto",
  impressoes: "Impressões",
  alcance: "Alcance",
  frequencia: "Frequência",
  cliques: "Cliques",
  cliques_link: "Cliques no link",
  ctr: "CTR",
  cpc: "CPC",
  cpm: "CPM",
  comissao: "Comissão",
  pedidos: "Pedidos",
  lucro: "Lucro",
  roi: "ROI",
};
export function savedCampaignColumns(value: unknown): CampaignColumn[] {
  const parsed = campaignColumnsSchema.safeParse(value);
  return parsed.success ? parsed.data : [...DEFAULT_CAMPAIGN_COLUMNS];
}
type MetricNumbers = Pick<
  Metric,
  "gasto" | "impressoes" | "alcance" | "cliques" | "cliques_link" | "comissao" | "pedidos"
> & { frequencia: number | null };
const divideMetric = (numerator: number, denominator: number) =>
  denominator === 0 ? null : numerator / denominator;
export function campaignMetricValues(
  row: MetricNumbers,
  nfPct = 0,
): Record<CampaignColumn, number | null> {
  const result = moneyResult(Number(row.comissao), Number(row.gasto), nfPct);
  return {
    gasto: Number(row.gasto),
    impressoes: Number(row.impressoes),
    alcance: Number(row.alcance),
    frequencia: row.frequencia === null ? null : Number(row.frequencia),
    cliques: Number(row.cliques),
    cliques_link: Number(row.cliques_link),
    ctr: divideMetric(Number(row.cliques_link), Number(row.impressoes)),
    cpc: divideMetric(Number(row.gasto), Number(row.cliques_link)),
    cpm: divideMetric(Number(row.gasto) * 1000, Number(row.impressoes)),
    comissao: Number(row.comissao),
    pedidos: Number(row.pedidos),
    lucro: result.lucro,
    roi: result.roi,
  };
}
export function campaignMetricTotals(rows: MetricNumbers[], nfPct = 0) {
  const sum = (key: Exclude<keyof MetricNumbers, "frequencia">) =>
    rows.reduce((total, row) => total + Number(row[key]), 0);
  const impressoes = sum("impressoes"),
    alcance = sum("alcance");
  // Daily reach cannot be deduplicated across days; total frequency uses the accumulated reach.
  return campaignMetricValues(
    {
      gasto: sum("gasto"),
      impressoes,
      alcance,
      frequencia: divideMetric(impressoes, alcance),
      cliques: sum("cliques"),
      cliques_link: sum("cliques_link"),
      comissao: sum("comissao"),
      pedidos: sum("pedidos"),
    },
    nfPct,
  );
}
export function formatCampaignMetric(column: CampaignColumn, value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  if (["gasto", "cpc", "cpm", "comissao", "lucro"].includes(column))
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
  if (column === "ctr")
    return new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 }).format(
      value,
    );
  if (column === "roi") return `${value.toFixed(2).replace(".", ",")}x`;
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: column === "frequencia" ? 2 : 0,
  }).format(value);
}
export type ManualSpend = Database["public"]["Tables"]["gasto_manual"]["Row"];
export const META_TAX = 0.1215;
export const campaignSubIdSchema = z.string().trim().max(250);
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) =>
      Number.isFinite(Date.parse(`${v}T00:00:00Z`)) &&
      new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v,
    "Data inválida",
  );
export const campaignInputSchema = z
  .object({
    produto_id: z.string().uuid(),
    nome: z.string().trim().min(1).max(250),
    sub_id: z.string().trim().min(1).max(250),
    link_url: z
      .string()
      .url()
      .max(2000)
      .refine((v) => {
        const u = new URL(v);
        return (
          u.protocol === "https:" &&
          (u.hostname === "shopee.com.br" || u.hostname.endsWith(".shopee.com.br"))
        );
      }, "Use um link Shopee"),
    titulo: z.string().trim().min(1).max(40),
    texto: z.string().trim().min(1).max(5000),
    orcamento_diario: z.number().finite().min(6).max(100000),
    idade_min: z.number().int().min(18).max(65),
    idade_max: z.number().int().min(18).max(65),
    genero: z.enum(["female", "male", "all"]),
  })
  .strict()
  .refine((v) => v.idade_max >= v.idade_min, "Faixa de idade inválida");
export function spDate(value: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
export function spHour(value: string) {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date(value)),
  );
}
export function dayBounds(date: string) {
  dateSchema.parse(date);
  const start = `${date}T00:00:00-03:00`;
  return { start, end: new Date(Date.parse(start) + 86400000).toISOString() };
}
export function daysInRange(start: string, end: string) {
  dateSchema.parse(start);
  dateSchema.parse(end);
  const n = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  if (n < 0 || n > 730) throw new Error("Escolha um período de até 731 dias.");
  return Array.from({ length: n + 1 }, (_, i) =>
    new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10),
  );
}
export function normalizeHeader(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}
export function saleStatus(raw: string): Sale["status"] {
  const s = normalizeHeader(raw);
  if (["pendente", "pendentes", "pending"].includes(s)) return "Pendente";
  if (["concluido", "concluidos", "completo", "completed", "complete"].includes(s))
    return "Concluído";
  if (["naopago", "naopagos", "unpaid"].includes(s)) return "Não pago";
  if (["cancelado", "cancelados", "cancelled", "canceled"].includes(s)) return "Cancelado";
  throw new Error(`Status de pedido não reconhecido: ${raw.slice(0, 40)}`);
}
export function saleAttribution(raw: string) {
  const s = normalizeHeader(raw);
  return [
    "direta",
    "direto",
    "direct",
    "sameitem",
    "sameshop",
    "orderedinsameshop",
    "mesmoitem",
    "mesmaloja",
  ].includes(s) ||
    s.includes("mesmaloja") ||
    s.includes("mesmoitem")
    ? ("direta" as const)
    : ("indireta" as const);
}
function csvDate(s: string, required = true): string | null {
  if (!s.trim()) {
    if (required) throw new Error("Horário ausente.");
    return null;
  }
  const t = s.trim();
  let value = t;
  if (/^\d{10}$/.test(t)) value = new Date(Number(t) * 1000).toISOString();
  else {
    const br = t.match(/^(\d{2})[/-](\d{2})[/-](\d{4})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?$/);
    if (br) value = `${br[3]}-${br[2]}-${br[1]}T${br[4] ?? "00:00:00"}-03:00`;
    else if (/^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/.test(t))
      value = `${t.replace(" ", "T")}${t.includes(":") ? "" : "T00:00:00"}-03:00`;
  }
  if (!Number.isFinite(Date.parse(value))) throw new Error("Horário inválido no CSV.");
  return new Date(value).toISOString();
}
function csvReader(text: string) {
  const { headers, rows } = parseCSV(text);
  const h = headers.map(normalizeHeader);
  const get = (row: string[], ...names: string[]) => {
    const i = h.findIndex((x) => names.map(normalizeHeader).includes(x));
    return i < 0 ? "" : (row[i] ?? "").trim();
  };
  const sub = (row: string[]) => {
    const parts = Array.from({ length: 5 }, (_, i) =>
      get(row, `Sub_id${i + 1}`, `Sub id ${i + 1}`),
    ).filter(Boolean);
    return parts.length ? parts.join("-") : get(row, "Sub ID", "Sub_id", "utmContent");
  };
  return { h, rows, get, sub };
}
export function parseShopeeSales(text: string): SaleInput[] {
  const { h, rows, get, sub } = csvReader(text);
  if (!h.includes("iddopedido") && !h.includes("orderid"))
    throw new Error("CSV de vendas: falta ID do pedido.");
  if (!h.includes("iddoitem") && !h.includes("itemid"))
    throw new Error("CSV de vendas: falta ID do item.");
  return rows.map((r, i) => {
    try {
      const order_id = get(r, "ID do pedido", "orderId"),
        item_id = get(r, "ID do item", "itemId");
      if (!order_id || !item_id) throw new Error("ID ausente.");
      const horario_pedido = csvDate(
        get(r, "Horário do pedido", "Tempo do pedido", "purchaseTime"),
      );
      if (!horario_pedido) throw new Error("Horário ausente.");
      return {
        order_id,
        item_id,
        status: saleStatus(get(r, "Status do Pedido", "orderStatus")),
        horario_pedido,
        horario_clique: csvDate(get(r, "Tempo dos Cliques", "Tempo de Clique", "Horário do clique", "clickTime"), false),
        produto: get(r, "Nome do Item", "Nome do produto", "productName"),
        loja: get(r, "Nome da Loja", "shopName"),
        categoria: get(r, "Categoria Global L1", "Categoria", "globalCategoryLv1Name"),
        preco: parseNum(get(r, "Preço(R$)", "Preço", "price")),
        quantidade: Math.max(0, Math.trunc(parseNum(get(r, "Qtd", "Quantidade", "qty")))),
        valor_compra: parseNum(get(r, "Valor de Compra(R$)", "Valor de Compra", "actualAmount")),
        comissao_liquida: parseNum(
          get(
            r,
            "Comissão líquida do afiliado(R$)",
            "Comissão líquida do afiliado",
            "Comissão líquida",
            "netCommission",
          ),
        ),
        tipo: saleAttribution(get(r, "Tipo de atribuição", "attributionType")),
        canal: get(r, "Canal", "channel"),
        sub_id: sub(r),
      };
    } catch (e) {
      throw new Error(`Linha ${i + 2}: ${e instanceof Error ? e.message : "Dados inválidos"}`);
    }
  });
}
export function parseShopeeClicks(text: string): ClickInput[] {
  const { rows, get, sub, h } = csvReader(text);
  if (!h.some((v) => ["horariodoclique", "tempodoscliques", "tempodeclique", "horario", "clicktime"].includes(v)))
    throw new Error("CSV de cliques: falta horário do clique.");
  return rows.map((r, i) => {
    const horario = csvDate(get(r, "Tempo dos Cliques", "Horário do clique", "Tempo de Clique", "Horário", "clickTime"));
    if (!horario) throw new Error(`Linha ${i + 2}: horário ausente.`);
    const sub_id = sub(r),
      canal = get(r, "Canal", "Referenciador", "channel");
    let hash = 2166136261;
    for (const c of r.join("|")) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    return {
      click_id:
        get(r, "ID dos Cliques", "ID do clique", "Click ID", "clickId") ||
        `csv-${horario}-${(hash >>> 0).toString(16)}`,
      horario,
      sub_id,
      canal,
    };
  });
}
export function eligibleSale(s: { status: string }) {
  return s.status === "Pendente" || s.status === "Concluído";
}
export function excludedSalesTotals(sales: Sale[]) {
  return (["Cancelado", "Não pago"] as const).map((status) => {
    const rows = sales.filter((sale) => sale.status === status);
    return {
      status,
      pedidos: new Set(rows.map((sale) => sale.order_id)).size,
      vendas: rows.reduce((total, sale) => total + Number(sale.valor_compra), 0),
      comissao: rows.reduce((total, sale) => total + Number(sale.comissao_liquida), 0),
    };
  });
}
export function filterSales(sales: Sale[], start: string, end: string, sub = "") {
  return sales.filter((s) => {
    const d = spDate(s.horario_pedido);
    return d >= start && d <= end && (!sub || s.sub_id === sub);
  });
}
export function moneyResult(comissao: number, gasto: number, nfPct = 0) {
  const impostoMeta = gasto * META_TAX,
    nf = (comissao * nfPct) / 100;
  return {
    comissao,
    gasto,
    impostoMeta,
    nf,
    lucro: comissao - gasto - impostoMeta - nf,
    roi: gasto + impostoMeta > 0 ? comissao / (gasto + impostoMeta) : null,
  };
}
export function salesTotals(sales: Sale[]) {
  const active = sales.filter(eligibleSale);
  const count = (rows: Sale[]) => new Set(rows.map((s) => s.order_id)).size;
  const sum = (rows: Sale[], key: "comissao_liquida" | "valor_compra") =>
    rows.reduce((n, s) => n + Number(s[key]), 0);
  const direct = active.filter((s) => s.tipo === "direta"),
    indirect = active.filter((s) => s.tipo === "indireta");
  return {
    comissao: sum(active, "comissao_liquida"),
    vendas: sum(active, "valor_compra"),
    pedidos: count(active),
    ativos: count(active),
    statuses: Object.fromEntries(
      ["Pendente", "Concluído", "Não pago", "Cancelado"].map((status) => [
        status,
        count(sales.filter((s) => s.status === status)),
      ]),
    ),
    diretas: {
      pedidos: count(direct),
      comissao: sum(direct, "comissao_liquida"),
      vendas: sum(direct, "valor_compra"),
    },
    indiretas: {
      pedidos: count(indirect),
      comissao: sum(indirect, "comissao_liquida"),
      vendas: sum(indirect, "valor_compra"),
    },
  };
}
export function groupSales(sales: Sale[], key: "sub_id" | "canal" | "categoria") {
  const groups = new Map<string, Sale[]>();
  for (const s of sales.filter(eligibleSale)) {
    const k = s[key] || "";
    const r = groups.get(k) ?? [];
    r.push(s);
    groups.set(k, r);
  }
  return [...groups]
    .map(([key, rows]) => ({ key, rows, ...salesTotals(rows) }))
    .sort((a, b) => b.comissao - a.comissao);
}
export function soldProducts(sales: Sale[]) {
  const groups = new Map<
    string,
    { produto: string; sub_id: string; quantidade: number; comissao: number }
  >();
  for (const s of sales.filter(eligibleSale)) {
    const key = `${s.item_id}|${s.sub_id}`;
    const p = groups.get(key) ?? {
      produto: s.produto,
      sub_id: s.sub_id,
      quantidade: 0,
      comissao: 0,
    };
    p.quantidade += Number(s.quantidade);
    p.comissao += Number(s.comissao_liquida);
    groups.set(key, p);
  }
  return [...groups.values()];
}
export function cookieBuckets(sales: Sale[]) {
  return Array.from({ length: 7 }, (_, i) => {
    const rows = sales.filter((s) => {
      if (!eligibleSale(s) || !s.horario_clique) return false;
      const hours = (Date.parse(s.horario_pedido) - Date.parse(s.horario_clique)) / 3600000;
      return hours >= 0 && Math.max(1, Math.ceil(hours / 24)) === i + 1;
    });
    return {
      dia: `Dia ${i + 1}`,
      pedidos: new Set(rows.map((s) => s.order_id)).size,
      comissao: rows.reduce((n, s) => n + Number(s.comissao_liquida), 0),
    };
  });
}
export function hourBuckets(sales: Sale[]) {
  return Array.from({ length: 24 }, (_, i) => ({
    hora: `${String(i).padStart(2, "0")}h`,
    pedidos: new Set(
      sales.filter((s) => eligibleSale(s) && spHour(s.horario_pedido) === i).map((s) => s.order_id),
    ).size,
  }));
}
export function conversionRows(sales: Sale[]) {
  return groupSales(sales, "sub_id").map((s) => ({
    sub_id: s.key,
    comissao: s.comissao,
    pedidos: s.ativos,
  }));
}
export function trafficSpend(
  sub: string,
  start: string,
  end: string,
  connected: boolean,
  campaigns: AdCampaign[],
  metrics: Metric[],
  manual: ManualSpend[],
) {
  const saved = manual.filter((m) => m.sub_id === sub && m.data >= start && m.data <= end);
  if (saved.length) return { valor: saved.reduce((n, m) => n + Number(m.valor), 0), manual: true };
  const ids = new Set(campaigns.filter((c) => c.sub_id === sub).map((c) => c.id));
  return {
    valor: connected
      ? metrics
          .filter((m) => ids.has(m.campanha_id) && m.data >= start && m.data <= end)
          .reduce((n, m) => n + Number(m.gasto), 0)
      : 0,
    manual: false,
  };
}
export const campaignStatusLabels: Record<string, string> = {
  pedido: "Pedido enviado",
  criando: "Criando",
  em_revisao: "Em revisão",
  ativa: "Ativa",
  pausada: "Pausada",
  encerrada: "Encerrada",
  erro: "Erro",
};
export function cleanAdText(s: string) {
  return s
    .replace(/```(?:\w+)?/g, "")
    .replace(/[*_#`]/g, "")
    .replace(/[“”"‘’]/g, "")
    .trim();
}
export function safeAdText(s: string) {
  return !/(coment4|envi0|l!nk|gr[aá]tis|frete gr[aá]tis|cupom|desconto|menor pre[cç]o|[uú]ltimas unidades|garantid|cura|emagre|R\$|\d+\s*%)/i.test(
    s,
  );
}
