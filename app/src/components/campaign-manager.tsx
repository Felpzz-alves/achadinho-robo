import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Pause, Play, Pencil, Trash2, Sparkles, Plus, Columns3 } from "lucide-react";
import { Button } from "./ui/button";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";
import { Checkbox } from "./ui/checkbox";
import { MediaPlayer } from "./v2-ui";
import { useStore } from "@/lib/store";
import { brl, campaignAffiliateLink } from "@/lib/logic";
import {
  createCampaign,
  campaignAction,
  generateAdWriting,
  saveCampaignColumns,
  saveCampaignSubId,
} from "@/lib/campaigns.functions";
import {
  campaignStatusLabels,
  CAMPAIGN_COLUMNS,
  campaignColumnLabels,
  savedCampaignColumns,
  campaignMetricValues,
  campaignMetricTotals,
  formatCampaignMetric,
  type CampaignColumn,
  campaignInputSchema,
  type AdCampaign,
  type Metric,
} from "@/lib/campaign-analysis";
import { DataTable, ResultSummary, Roi, type CampaignData } from "./campaign-sales";
import { toast } from "sonner";
export function CampaignManager({
  data,
  refresh,
}: {
  data: CampaignData;
  refresh: () => Promise<unknown>;
}) {
  const s = useStore();
  const create = useServerFn(createCampaign),
    generate = useServerFn(generateAdWriting);
  const saveColumns = useServerFn(saveCampaignColumns);
  const [columnOverride, setColumnOverride] = useState<CampaignColumn[] | null>(null);
  const [savingColumns, setSavingColumns] = useState(false);
  const columns = columnOverride ?? savedCampaignColumns(data.profile.colunas_campanha);
  async function changeColumn(column: CampaignColumn, checked: boolean) {
    if (savingColumns) return;
    const previous = columns;
    const next = checked ? [...columns, column] : columns.filter((value) => value !== column);
    setColumnOverride(next);
    setSavingColumns(true);
    try {
      const saved = await saveColumns({ data: { columns: next } });
      setColumnOverride(saved.columns);
      await refresh();
    } catch (error) {
      setColumnOverride(previous);
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar as colunas.");
    } finally {
      setSavingColumns(false);
    }
  }
  const products = s.products.filter((p) => p.finalPath);
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [writing, setWriting] = useState(false),
    [error, setError] = useState("");
  const [form, setForm] = useState({
    produto_id: "",
    nome: "",
    sub_id: "",
    link_url: "",
    titulo: "",
    texto: "",
    orcamento_diario: 25,
    idade_min: 18,
    idade_max: 45,
    genero: "female" as "female" | "male" | "all",
  });
  const connected = !!data.profile.meta_ad_account_id;
  const selected = products.find((p) => p.id === form.produto_id);
  const gasto = data.metrics.reduce((n, m) => n + Number(m.gasto), 0),
    comissao = data.metrics.reduce((n, m) => n + Number(m.comissao), 0);
  async function ai(productId = form.produto_id) {
    if (!productId || writing) return;
    setWriting(true);
    setError("");
    try {
      const text = await generate({ data: { productId } });
      setForm((f) => (f.produto_id === productId ? { ...f, ...text } : f));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível gerar o texto.");
    } finally {
      setWriting(false);
    }
  }
  async function submit() {
    if (busy) return;
    setError("");
    const parsed = campaignInputSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Confira os campos da campanha.");
      return;
    }
    setBusy(true);
    try {
      await create({ data: parsed.data });
      await refresh();
      setOpen(false);
      toast.success("Pedido enviado ao robô");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível criar a campanha.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <ResultSummary gasto={gasto} comissao={comissao} nf={Number(data.profile.imposto_nf_pct)} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">
          {data.campaigns.filter((c) => c.status === "ativa").length} campanhas ativas · Os números
          de hoje aparecem amanhã
        </span>
        <div className="flex flex-wrap gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button size="sm" variant="outline">
                <Columns3 className="size-4" />
                Colunas
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="max-h-[70vh] w-64 overflow-y-auto">
              <div className="grid gap-1">
                {CAMPAIGN_COLUMNS.map((column) => (
                  <label
                    key={column}
                    className="flex cursor-pointer items-center gap-3 py-2 text-sm"
                  >
                    <Checkbox
                      checked={columns.includes(column)}
                      disabled={savingColumns}
                      onCheckedChange={(checked) => void changeColumn(column, checked === true)}
                    />
                    {campaignColumnLabels[column]}
                  </label>
                ))}
              </div>
            </PopoverContent>
          </Popover>
          <Button size="sm" onClick={() => setOpen(!open)}>
            <Plus className="size-4" />
            Nova campanha
          </Button>
        </div>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Com o Meta conectado, o robô lê o link de cada anúncio e liga a campanha ao Sub ID sozinho, mesmo com nomes diferentes. Você pode corrigir pelo lápis.
      </p>
      {open && (
        <section className="mb-6 min-w-0 rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 font-sans text-base font-semibold">Nova campanha</h2>
          {!connected && (
            <p className="mb-4 text-sm text-destructive">
              Conecte o Meta Ads para criar campanhas.{" "}
              <Link to="/conectar-contas" className="underline">
                Conectar contas
              </Link>
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <fieldset disabled={!connected || busy} className="grid min-w-0 gap-3 md:grid-cols-2">
              <label className="grid min-w-0 gap-1 text-xs">
                Produto com vídeo finalizado
                <select
                  className="field !h-8 !min-h-8 !py-0 !text-sm"
                  required
                  value={form.produto_id}
                  onChange={(e) => {
                    const p = products.find((p) => p.id === e.target.value);
                    setForm((f) => ({
                      ...f,
                      produto_id: p?.id || "",
                      sub_id: p?.subId || "",
                      link_url: p ? campaignAffiliateLink(p) : "",
                      nome: p ? `CA | ${p.nome} | ${p.subId}` : "",
                      titulo: "",
                      texto: p?.adText || "",
                    }));
                    if (p) void ai(p.id);
                  }}
                >
                  <option value="">Selecione o produto</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid min-w-0 gap-1 text-xs">
                Nome da campanha
                <input
                  className="field !h-8 !min-h-8 !py-0 !text-sm"
                  required
                  maxLength={250}
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
              </label>
              <label className="grid min-w-0 gap-1 text-xs">
                Sub ID
                <input
                  className="field !h-8 !min-h-8 !py-0 !text-sm"
                  required
                  maxLength={250}
                  value={form.sub_id}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sub_id: e.target.value,
                      nome: selected ? `CA | ${selected.nome} | ${e.target.value}` : form.nome,
                    })
                  }
                />
              </label>
              <label className="grid min-w-0 gap-1 text-xs">
                Link Shopee
                <input
                  className="field !h-8 !min-h-8 !py-0 !text-sm"
                  type="url"
                  required
                  value={form.link_url}
                  onChange={(e) => setForm({ ...form, link_url: e.target.value })}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid min-w-0 gap-1 text-xs">
                  Orçamento diário (R$)
                  <input
                    className="field !h-8 !min-h-8 !py-0 !text-sm"
                    type="number"
                    step="0.01"
                    min={6}
                    max={100000}
                    required
                    value={form.orcamento_diario}
                    onChange={(e) => setForm({ ...form, orcamento_diario: Number(e.target.value) })}
                  />
                </label>
                <label className="grid min-w-0 gap-1 text-xs">
                  Gênero
                  <select
                    className="field !h-8 !min-h-8 !py-0 !text-sm"
                    value={form.genero}
                    onChange={(e) =>
                      setForm({ ...form, genero: e.target.value as "female" | "male" | "all" })
                    }
                  >
                    <option value="female">Mulheres</option>
                    <option value="male">Homens</option>
                    <option value="all">Todos</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid min-w-0 gap-1 text-xs">
                  Idade mínima
                  <input
                    className="field !h-8 !min-h-8 !py-0 !text-sm"
                    type="number"
                    min={18}
                    max={65}
                    required
                    value={form.idade_min}
                    onChange={(e) => setForm({ ...form, idade_min: Number(e.target.value) })}
                  />
                </label>
                <label className="grid min-w-0 gap-1 text-xs">
                  Idade máxima
                  <input
                    className="field !h-8 !min-h-8 !py-0 !text-sm"
                    type="number"
                    min={form.idade_min}
                    max={65}
                    required
                    value={form.idade_max}
                    onChange={(e) => setForm({ ...form, idade_max: Number(e.target.value) })}
                  />
                </label>
              </div>
              <label className="grid min-w-0 gap-1 text-xs">
                Título · {form.titulo.length}/40
                <input
                  className="field !h-8 !min-h-8 !py-0 !text-sm"
                  required
                  maxLength={40}
                  value={form.titulo}
                  onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                />
              </label>
              <div className="flex items-end">
                <Button
          size="sm"
                  type="button"
                  variant="outline"
                  disabled={writing || !form.produto_id}
                  onClick={() => void ai()}
                >
                  <Sparkles className="size-4" />
                  {writing ? "Gerando…" : "Gerar texto com IA"}
                </Button>
              </div>
              <label className="grid min-w-0 gap-1 text-xs md:col-span-2">
                Texto do anúncio
                <textarea
                  className="field min-h-28"
                  required
                  maxLength={5000}
                  value={form.texto}
                  onChange={(e) => setForm({ ...form, texto: e.target.value })}
                />
              </label>
              {selected?.finalPath && (
                <div className="w-36">
                  <MediaPlayer path={selected.finalPath} ownerOnly portrait />
                </div>
              )}
              <div className="flex items-end justify-end">
                <Button size="sm" type="submit" disabled={busy || writing || !connected}>
                  {busy ? "Enviando…" : "Enviar pedido de campanha"}
                </Button>
              </div>
            </fieldset>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {!products.length && (
            <p className="mt-3 text-sm text-muted-foreground">
              Finalize um vídeo em Produtos e edição para criar a campanha.
            </p>
          )}
        </section>
      )}
      {!data.campaigns.length && (
        <div className="border-y border-border py-12 text-center">
          <h2 className="font-sans text-base font-semibold">Nenhuma campanha ainda</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Seus pedidos e resultados aparecerão aqui.
          </p>
        </div>
      )}
      <div className="grid min-w-0 gap-3">
        {[...data.campaigns]
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .map((c) => (
            <CampaignCard
              key={c.id}
              campaign={c}
              metrics={data.metrics.filter((m) => m.campanha_id === c.id)}
              columns={columns}
              nf={Number(data.profile.imposto_nf_pct)}
              refresh={refresh}
            />
          ))}
      </div>
    </>
  );
}
function CampaignCard({
  campaign: c,
  metrics,
  columns,
  nf,
  refresh,
}: {
  campaign: AdCampaign;
  metrics: Metric[];
  columns: CampaignColumn[];
  nf: number;
  refresh: () => Promise<unknown>;
}) {
  const action = useServerFn(campaignAction);
  const saveSubId = useServerFn(saveCampaignSubId);
  const [editingSubId, setEditingSubId] = useState(false);
  const [subId, setSubId] = useState(c.sub_id);
  const [savingSubId, setSavingSubId] = useState(false);
  async function submitSubId() {
    if (savingSubId) return;
    setSavingSubId(true);
    try {
      await saveSubId({ data: { id: c.id, sub_id: subId } });
      await refresh();
      setEditingSubId(false);
      toast.success("Sub ID salvo");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o Sub ID.");
    } finally {
      setSavingSubId(false);
    }
  }
  const [busy, setBusy] = useState(false),
    [editing, setEditing] = useState(false),
    [budget, setBudget] = useState(String(c.orcamento_diario));
  const totals = campaignMetricTotals(metrics, nf);
  function metricCells(values: Record<CampaignColumn, number | null>, total = false) {
    return columns.map((column) => (
      <td
        key={column}
        className="whitespace-nowrap px-3 py-2 text-right tabular-nums"
        title={
          total && column === "alcance"
            ? "Soma dos alcances diários; uma pessoa pode aparecer em mais de um dia."
            : total && column === "frequencia"
              ? "Impressões totais divididas pela soma dos alcances diários."
              : undefined
        }
      >
        {column === "roi" && values[column] !== null ? (
          <Roi value={values[column]} />
        ) : (
          formatCampaignMetric(column, values[column])
        )}
      </td>
    ));
  }
  async function run(acao: "pausar" | "ativar" | "orcamento" | "excluir") {
    if (busy) return;
    if (acao === "excluir" && !window.confirm("Solicitar a exclusão desta campanha ao robô?"))
      return;
    setBusy(true);
    try {
      await action({
        data: { id: c.id, acao, ...(acao === "orcamento" ? { orcamento: Number(budget) } : {}) },
      });
      await refresh();
      setEditing(false);
      toast.success("Alteração enviada ao robô");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="min-w-0 rounded-lg border border-border bg-card p-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 break-words font-sans text-sm font-semibold">{c.nome || c.produto}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="min-w-0 break-all">{c.sub_id}</span>
            <Button variant="ghost" size="icon" className="size-7 shrink-0" title="Editar Sub ID" aria-label="Editar Sub ID" onClick={() => {
              setSubId(c.sub_id);
              setEditingSubId(!editingSubId);
            }} disabled={savingSubId}>
              <Pencil className="size-3.5" />
            </Button>
            {!c.sub_id.trim() ? (
              <span className="shrink-0 whitespace-nowrap rounded bg-danger-soft px-2 py-0.5 text-xs text-destructive" title="Não achamos Sub ID no link do anúncio. Clique no lápis para informar.">Sem Sub ID</span>
            ) : c.sub_id_origem === "auto" ? (
              <span className="shrink-0 whitespace-nowrap rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">Sub ID automático</span>
            ) : null}
          </div>
          {editingSubId && (
            <form className="mt-2 flex min-w-0 gap-2" onSubmit={(event) => { event.preventDefault(); void submitSubId(); }}>
              <input aria-label="Sub ID da campanha" className="field !h-8 !min-h-8 !py-0 !text-sm min-w-0 flex-1" maxLength={250} value={subId} onChange={(event) => setSubId(event.target.value)} disabled={savingSubId} />
              <Button size="sm" type="submit" className="h-8 shrink-0" disabled={savingSubId}>{savingSubId ? "Salvando…" : "Salvar"}</Button>
            </form>
          )}
          <div className="mt-1 text-xs text-muted-foreground">
            {brl(Number(c.orcamento_diario))}/dia · Dia {c.dia_teste} de 3
          </div>
        </div>
        <span
          className={`chip shrink-0 whitespace-nowrap ${c.status === "ativa" ? "bg-success-soft text-success" : c.status === "erro" ? "bg-danger-soft text-destructive" : "bg-muted"}`}
        >
          {campaignStatusLabels[c.status] || "Aguardando"}
        </span>
      </header>
      {c.error_message && (
        <p
          role="alert"
          className="mt-3 break-words rounded bg-danger-soft p-3 text-sm text-destructive"
        >
          {c.error_message}
        </p>
      )}
      {c.recomendacao && (
        <p className="mt-3 rounded border-l-2 border-primary bg-secondary p-3 text-sm">
          {c.recomendacao}
        </p>
      )}
      {c.acao && (
        <p className="mt-2 text-xs text-primary">
          Pedido de{" "}
          {(
            {
              pausar: "pausa",
              ativar: "ativação",
              orcamento: "alteração de orçamento",
              excluir: "exclusão",
            } as Record<string, string>
          )[c.acao] || "alteração"}{" "}
          aguardando o robô
        </p>
      )}
      <div className="mt-4">
        <DataTable numericHeaders headers={["Data", ...columns.map((column) => campaignColumnLabels[column])]}>
          {[...metrics]
            .sort((a, b) => a.data.localeCompare(b.data))
            .map((m) => {
              return (
                <tr key={m.id}>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{m.data}</td>
                  {metricCells(campaignMetricValues(m, nf))}
                </tr>
              );
            })}
          <tr className="font-semibold">
            <td className="px-3 py-2">Total</td>
            {metricCells(totals, true)}
          </tr>
        </DataTable>
      </div>
      {!metrics.length && (
        <p className="mt-2 text-xs text-muted-foreground">
          Aguardando o primeiro relatório do robô.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !!c.acao || c.status === "encerrada" || c.status === "pausada"}
          onClick={() => void run("pausar")}
        >
          <Pause className="size-4" />
          Pausar
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !!c.acao || c.status === "ativa" || c.status === "encerrada"}
          onClick={() => void run("ativar")}
        >
          <Play className="size-4" />
          Ativar
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !!c.acao || c.status === "encerrada"}
          onClick={() => setEditing(!editing)}
        >
          <Pencil className="size-4" />
          Alterar orçamento
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || !!c.acao || c.status === "encerrada"}
          onClick={() => void run("excluir")}
        >
          <Trash2 className="size-4" />
          Excluir
        </Button>
      </div>
      {editing && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="grid min-w-0 gap-1 text-xs">
            Novo orçamento diário (R$)
            <input
              className="field !h-8 !min-h-8 !py-0 !text-sm max-w-40"
              type="number"
              min={6}
              step="0.01"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </label>
          <Button
          size="sm"
            disabled={busy || !Number.isFinite(Number(budget)) || Number(budget) < 6}
            onClick={() => void run("orcamento")}
          >
            Enviar alteração
          </Button>
        </div>
      )}
    </article>
  );
}
