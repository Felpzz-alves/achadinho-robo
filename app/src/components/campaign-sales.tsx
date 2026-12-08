import { useMemo, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Upload, Pencil, Check, Undo2, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { brl } from "@/lib/logic";
import { CampaignCsvImports } from "./campaign-csv-imports";
import {
  campaignData,
  saveNfTax,
  saveTrafficSpend,
} from "@/lib/campaigns.functions";
import {
  spDate,
  filterSales,
  salesTotals,
  excludedSalesTotals,
  groupSales,
  soldProducts,
  cookieBuckets,
  hourBuckets,
  moneyResult,
  trafficSpend,
  type Sale,
} from "@/lib/campaign-analysis";
export type CampaignData = Awaited<ReturnType<typeof campaignData>>;
export function ResultSummary({
  comissao,
  gasto,
  nf = 0,
}: {
  comissao: number;
  gasto: number;
  nf?: number;
}) {
  const r = moneyResult(comissao, gasto, nf);
  return (
    <div className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {[
        ["Gasto total", brl(r.gasto)],
        ["Comissão total", brl(r.comissao)],
        ["Lucro líquido", brl(r.lucro)],
        ["ROI", r.roi === null ? "—" : `${r.roi.toFixed(2)}x`],
      ].map(([label, value]) => (
        <div
          key={label}
          className="min-w-0 rounded-lg border border-border bg-card p-4"
        >
          <div className="font-sans text-xs text-muted-foreground">{label}</div>
          <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
        </div>
      ))}
    </div>
  );
}
export function DataTable({ headers, children, numericHeaders = false }: { headers: string[]; children: ReactNode; numericHeaders?: boolean }) {
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border text-xs text-muted-foreground">
          <tr>
            {headers.map((h, index) => (
              <th key={h} className={`whitespace-nowrap px-3 py-2 font-medium ${numericHeaders && index > 0 ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}
const cell = "px-3 py-2 align-top tabular-nums";
export function Roi({ value }: { value: number | null }) {
  return (
    <span
      className={`chip ${value === null ? "bg-muted" : value >= 1 ? "bg-success-soft text-success" : "bg-danger-soft text-destructive"}`}
    >
      {value === null ? "ROI —" : `ROI ${value.toFixed(2)}x`}
    </span>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-3 min-w-0 rounded-lg border border-border bg-card p-4">
      <h2 className="mb-3 font-sans text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}
function SpendEditor({
  sub,
  start,
  end,
  valor,
  manual,
  connected,
  refresh,
}: {
  sub: string;
  start: string;
  end: string;
  valor: number;
  manual: boolean;
  connected: boolean;
  refresh: () => Promise<unknown>;
}) {
  const save = useServerFn(saveTrafficSpend);
  const [editing, setEditing] = useState(!connected),
    [input, setInput] = useState(String(valor)),
    [busy, setBusy] = useState(false);
  async function run(reset = false) {
    setBusy(true);
    try {
      await save({ data: { sub_id: sub, start, end, valor: Number(input), reset } });
      await refresh();
      setEditing(false);
      toast.success(reset ? "Gasto automático restaurado" : "Gasto salvo para o período");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {editing ? (
        <div className="flex items-center gap-1">
          <input
            key={`${start}-${end}-${sub}`}
            aria-label={`Gasto de ${sub || "sem Sub ID"}`}
            type="number"
            min="0"
            step="0.01"
            className="field w-28"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <Button
            size="icon"
            variant="ghost"
            title="Salvar gasto do período"
            aria-label="Salvar gasto do período"
            disabled={busy || !Number.isFinite(Number(input)) || Number(input) < 0}
            onClick={() => void run()}
          >
            <Check className="size-4" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          {brl(valor)}
          <Button
            size="icon"
            variant="ghost"
            title="Editar gasto do período"
            aria-label="Editar gasto do período"
            onClick={() => {
              setInput(String(valor));
              setEditing(true);
            }}
          >
            <Pencil className="size-3" />
          </Button>
        </div>
      )}
      <span className="text-[11px] text-muted-foreground">
        {manual ? "Gasto informado" : connected ? "Gasto Meta automático" : "Gasto manual"}
      </span>
      {manual && connected && (
        <Button
          variant="ghost"
          size="sm"
          title="Restaurar gasto automático"
          aria-label="Restaurar gasto automático"
          disabled={busy}
          onClick={() => void run(true)}
        >
          <Undo2 className="size-3" />
        </Button>
      )}
    </div>
  );
}
export function SalesAnalysis({
  data,
  refresh,
}: {
  data: CampaignData;
  refresh: () => Promise<unknown>;
}) {
  const saveTax = useServerFn(saveNfTax);
  const latest =
    data.sales.reduce((max, s) => {
      const d = spDate(s.horario_pedido);
      return d > max ? d : max;
    }, "") || spDate(new Date().toISOString());
  const [startInput, setStart] = useState(""),
    [endInput, setEnd] = useState(""),
    [sub, setSub] = useState(""),
    [subSearch, setSubSearch] = useState(""),
    [nf, setNf] = useState<string | null>(null),
    [taxBusy, setTaxBusy] = useState(false);
  const start = startInput || latest,
    end = endInput || latest;
  const sales = useMemo(
    () => filterSales(data.sales, start, end, sub),
    [data.sales, start, end, sub],
  );
  const totals = salesTotals(sales),
    excluded = excludedSalesTotals(sales),
    groups = groupSales(sales, "sub_id");
  const connected = !!data.profile.meta_ad_account_id;
  const nfPct = Number(data.profile.imposto_nf_pct);
  const [productSearch, setProductSearch] = useState(""),
    [productSub, setProductSub] = useState(""),
    [order, setOrder] = useState("mais vendidos"),
    [perPage, setPerPage] = useState(10),
    [page, setPage] = useState(1);
  const products = soldProducts(sales)
    .filter(
      (p) =>
        p.produto.toLocaleLowerCase("pt-BR").includes(productSearch.toLocaleLowerCase("pt-BR")) &&
        p.sub_id.toLocaleLowerCase("pt-BR").includes(productSub.toLocaleLowerCase("pt-BR")),
    )
    .sort((a, b) =>
      order === "mais vendidos" ? b.quantidade - a.quantidade : b.comissao - a.comissao,
    );
  const pages = Math.max(1, Math.ceil(products.length / perPage)),
    currentPage = Math.min(page, pages);
  const cookies = cookieBuckets(sales),
    hours = hourBuckets(sales);
  const clicks = data.clicks.filter((c) => {
    const d = spDate(c.horario);
    return d >= start && d <= end && (!sub || c.sub_id === sub);
  }).length;
  async function nfSave() {
    setTaxBusy(true);
    try {
      await saveTax({ data: { pct: Number(nf ?? nfPct) } });
      await refresh();
      setNf(null);
      toast.success("Imposto NF salvo");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setTaxBusy(false);
    }
  }
  return (
    <>
      <section className="pb-6">
        <CampaignCsvImports files={data.files} refresh={refresh} onImported={() => { setStart(""); setEnd(""); }} />
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-xs">
            De
            <input
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              type="date"
              value={start}
              max={end}
              onChange={(e) => {
                setStart(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Até
            <input
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              type="date"
              value={end}
              min={start}
              onChange={(e) => {
                setEnd(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Sub ID
            <select
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              value={sub}
              onChange={(e) => {
                setSub(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todos</option>
              {[...new Set(data.sales.map((s) => s.sub_id).filter(Boolean))].sort().map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {data.sales.length} itens importados · {clicks} cliques no período
        </p>
      </section>
      <div className="mb-3 grid gap-3 lg:grid-cols-3">
      <div className="min-w-0 rounded-lg border-l-4 border-primary bg-foreground p-4 text-background">
        <h2 className="font-sans text-xs opacity-80">Comissão líquida — Pendentes + Concluídos</h2>
        <div className="mt-1 font-display text-3xl font-semibold tabular-nums text-primary">
          {brl(totals.comissao)}
        </div>
      </div>
      <div className="min-w-0 rounded-lg border border-border bg-card p-4 text-xs text-muted-foreground lg:col-span-2" role="region" aria-label="Fora do cálculo">
        <h2 className="mb-2 font-sans text-xs font-semibold">Fora do cálculo</h2>
        <div className="grid grid-cols-3 items-center gap-x-2 gap-y-2">
          <span>Pedidos</span>
          <span className="whitespace-nowrap text-right">Vendas</span>
          <span className="whitespace-nowrap text-right">Comissão</span>
          {excluded.map((row) => (
            <div key={row.status} className="contents">
              <div className="min-w-0">
                <span className="block font-medium">{row.status === "Cancelado" ? "Cancelados" : "Não pagos"}</span>
                <span className="tabular-nums">{row.pedidos} {row.pedidos === 1 ? "pedido" : "pedidos"}</span>
              </div>
              <span className="whitespace-nowrap text-right tabular-nums">{brl(row.vendas)}</span>
              <span className="whitespace-nowrap text-right tabular-nums">{brl(row.comissao)}</span>
            </div>
          ))}
        </div>
      </div>
      </div>
      <div className="mb-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg bg-foreground p-4 text-background">
          <h2 className="font-sans text-xs opacity-80">Pedidos únicos</h2>
          <div className="mt-1 text-xl font-semibold tabular-nums">{totals.pedidos}</div>
          <div className="mt-1 text-xs opacity-70">Pendentes + Concluídos</div>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {Object.entries(totals.statuses).map(([s, n]) => (
              <span className="whitespace-nowrap rounded border border-background/20 px-2 py-0.5" key={s}>
                {s === "Pendente"
                  ? "Pendentes"
                  : s === "Concluído"
                    ? "Concluídos"
                    : s === "Não pago"
                      ? "Não pagos"
                      : "Cancelados"}
                : {n}
              </span>
            ))}
          </div>
        </div>
        <div className="rounded-lg bg-foreground p-4 text-background">
          <h2 className="font-sans text-xs opacity-80">Total em vendas</h2>
          <div className="mt-1 text-xl font-semibold tabular-nums">{brl(totals.vendas)}</div>
          <div className="mt-1 text-xs opacity-70">Pendentes + Concluídos</div>
          <div className="mt-2 text-xs opacity-80">
            Diretas: {brl(totals.diretas.vendas)} · Indiretas: {brl(totals.indiretas.vendas)}
          </div>
        </div>
        {([
          ["Diretas", totals.diretas],
          ["Indiretas", totals.indiretas],
        ] as const).map(([label, r]) => (
          <div key={label} className="rounded-lg border border-border bg-card p-4">
            <h2 className="font-sans text-xs text-muted-foreground">Vendas {label.toLowerCase()}</h2>
            <div className="mt-1 text-xl font-semibold tabular-nums">{r.pedidos} pedidos</div>
            <div className="text-sm tabular-nums text-primary">{brl(r.comissao)}</div>
            <div className="mt-1 text-xs text-muted-foreground">Pendentes + Concluídos</div>
          </div>
        ))}
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        Diretas: compra do mesmo item ou da mesma loja do link clicado. Indiretas: compra de
        outros produtos ou lojas. Um pedido com ambos pode aparecer nas duas categorias.
      </p>
      {!data.sales.length && (
        <div className="py-5 text-center text-sm text-muted-foreground">
          Nenhum relatório importado ainda.
        </div>
      )}
      <div className="mb-3 grid min-w-0 items-stretch gap-3 lg:grid-cols-2 [&>section]:mb-0">
        <Section title="Cookies (7 dias)">
          {(() => {
            const max = Math.max(1, ...cookies.map((c) => c.pedidos));
            return (
              <div className="grid gap-0.5">
                {cookies.map((c) => (
                  <div key={c.dia} className="flex h-6 items-center gap-2 text-xs">
                    <span className="w-12 shrink-0 whitespace-nowrap">{c.dia}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded bg-muted">
                      <div
                        className="h-full rounded bg-primary"
                        style={{ width: `${(c.pedidos / max) * 100}%` }}
                      />
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-right tabular-nums">
                      {c.pedidos} pedidos · {brl(c.comissao)}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()}
          <p className="mt-2 text-xs text-muted-foreground">
            Pendentes + Concluídos. Dia 1: até 24h após o clique. Sem horário de clique, o pedido
            não entra nas barras.
          </p>
        </Section>
        <Section title="Pedidos por hora (Pendentes + Concluídos)">
          <div className="h-[180px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hours}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="hora" tick={{ fontSize: 10 }} interval={3} />
                <YAxis allowDecimals={false} width={26} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="pedidos" name="Pedidos" fill="var(--primary)" maxBarSize={10} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>
      <Section title="Sub IDs — Desempenho e lucro">
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <label className="grid min-w-48 flex-1 gap-1 text-xs">
            Buscar Sub ID
            <input
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              type="search"
              value={subSearch}
              onChange={(e) => setSubSearch(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Imposto NF %
            <div className="flex gap-1">
              <input
                className="field w-24"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={nf ?? String(nfPct)}
                onChange={(e) => setNf(e.target.value)}
              />
              <Button
                size="icon"
                title="Salvar imposto NF"
                aria-label="Salvar imposto NF"
                disabled={
                  taxBusy ||
                  !Number.isFinite(Number(nf ?? nfPct)) ||
                  Number(nf ?? nfPct) < 0 ||
                  Number(nf ?? nfPct) > 100
                }
                onClick={() => void nfSave()}
              >
                <Check className="size-4" />
              </Button>
            </div>
          </label>
        </div>
        <DataTable
          headers={[
            "Sub ID",
            "Pedidos",
            "Vendas brutas",
            "Comissão",
            "Gasto com tráfego",
            "Lucro líquido",
          ]}
        >
          {groups
            .filter((g) =>
              g.key.toLocaleLowerCase("pt-BR").includes(subSearch.toLocaleLowerCase("pt-BR")),
            )
            .map((g) => {
              const spend = trafficSpend(
                  g.key,
                  start,
                  end,
                  connected,
                  data.campaigns,
                  data.metrics,
                  data.manual,
                ),
                r = moneyResult(g.comissao, spend.valor, nfPct);
              return (
                <tr key={g.key}>
                  <td className={cell}>
                    <strong>{g.key || "Sem Sub ID"}</strong>
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer text-primary">Ver produtos</summary>
                      <ul className="mt-2 max-w-64 space-y-2">
                        {soldProducts(g.rows).map((p, i) => (
                          <li key={i}>
                            {p.produto} · {p.quantidade} · {brl(p.comissao)}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </td>
                  <td className={cell}>{g.ativos}</td>
                  <td className={cell}>{brl(g.vendas)}</td>
                  <td className={cell}>{brl(g.comissao)}</td>
                  <td className={cell}>
                    <SpendEditor
                      key={`${start}-${end}-${g.key}-${spend.valor}-${spend.manual}`}
                      sub={g.key}
                      start={start}
                      end={end}
                      valor={spend.valor}
                      manual={spend.manual}
                      connected={connected}
                      refresh={refresh}
                    />
                    <div className="mt-2 whitespace-nowrap text-[11px] text-muted-foreground">
                      Imposto Meta (12,15%): {brl(r.impostoMeta)}
                    </div>
                  </td>
                  <td className={cell}>
                    <strong className={r.lucro >= 0 ? "text-success" : "text-destructive"}>
                      {brl(r.lucro)}
                    </strong>
                    <div className="my-1">
                      <Roi value={r.roi} />
                    </div>
                    <div className="text-[11px] text-muted-foreground">NF: −{brl(r.nf)}</div>
                  </td>
                </tr>
              );
            })}
        </DataTable>
      </Section>
      <Section title="Canal — Quantidade & Comissão">
        <GroupedTable sales={sales} kind="canal" />
      </Section>
      <Section title="Todos os produtos vendidos">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-xs">
            Busca produto
            <input
              type="search"
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              value={productSearch}
              onChange={(e) => {
                setProductSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Busca Sub ID
            <input
              type="search"
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              value={productSub}
              onChange={(e) => {
                setProductSub(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="grid gap-1 text-xs">
            Ordenar
            <select
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              value={order}
              onChange={(e) => {
                setOrder(e.target.value);
                setPage(1);
              }}
            >
              <option value="mais vendidos">Mais vendidos</option>
              <option value="maior comissão">Maior comissão</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs">
            Itens por página
            <select
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <DataTable headers={["Produto", "Sub ID", "Qtd", "Comissão"]}>
          {products.slice((currentPage - 1) * perPage, currentPage * perPage).map((p, i) => (
            <tr key={`${p.produto}-${p.sub_id}-${i}`}>
              <td className={cell}>{p.produto}</td>
              <td className={cell}>{p.sub_id || "—"}</td>
              <td className={cell}>{p.quantidade}</td>
              <td className={cell}>{brl(p.comissao)}</td>
            </tr>
          ))}
        </DataTable>
        <div className="mt-4 flex items-center justify-end gap-3 text-xs">
          <span>
            {products.length} produtos · Página {currentPage} de {pages}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Página anterior"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Próxima página"
            disabled={currentPage >= pages}
            onClick={() => setPage(currentPage + 1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </Section>
      <Section title="Categorias — Vendas e Comissão">
        <GroupedTable sales={sales} kind="categoria" />
      </Section>
    </>
  );
}
function GroupedTable({ sales, kind }: { sales: Sale[]; kind: "canal" | "categoria" }) {
  return (
    <DataTable
      headers={[kind === "canal" ? "Canal" : "Categoria", "Pedidos", "Vendas brutas", "Comissão"]}
    >
      {groupSales(sales, kind).map((g) => (
        <tr key={g.key}>
          <td className={cell}>{g.key || "Não informado"}</td>
          <td className={cell}>{g.ativos}</td>
          <td className={cell}>{brl(g.vendas)}</td>
          <td className={cell}>{brl(g.comissao)}</td>
        </tr>
      ))}
    </DataTable>
  );
}
