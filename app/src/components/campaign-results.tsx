import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { campaignAction } from "@/lib/campaigns.functions";
import { Button } from "@/components/ui/button";
import { Info, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CsvImporter, Empty, PageHeader, seo } from "@/components/kit";
import {
  removeItem,
  replaceConversionsForDate,
  uid,
  upsert,
  upsertMany,
  useStore,
} from "@/lib/store";
import { addDays, brl, fmtDate, parseNum, spNow, type ResultStatus } from "@/lib/logic";
import { campaignResults } from "@/lib/alerts";

const ST: Record<ResultStatus, [string, string]> = {
  pausar: ["Recomendo pausar", "bg-danger-soft text-destructive"],
  atencao: ["Atenção", "bg-warning-soft"],
  aprovado: ["Teste aprovado", "bg-success-soft text-success"],
  testando: ["Testando", "bg-secondary"],
  "sem-dados": ["Sem dados", "bg-muted"],
};

export function CampaignResults() {
  const s = useStore();
  const requestAction = useServerFn(campaignAction);
  const [pendingPause, setPendingPause] = useState("");
  const today = spNow().date;
  const ontem = addDays(today, -1);
  const [m, setM] = useState({
    data: ontem,
    subId: s.campaigns[0]?.subId ?? "",
    valor: "",
    cliques: "",
  });
  const [spendDate, setSpendDate] = useState(ontem);
  const [convDate, setConvDate] = useState(ontem);
  const rows = campaignResults(s, today);
  const matchSub = (v: string) =>
    s.campaigns.find((c) => v.toLowerCase().includes(c.subId.toLowerCase()))?.subId ?? v.trim();

  const days = Array.from(
    new Set([...s.spend.map((e) => e.data), ...s.conversions.map((e) => e.data)]),
  )
    .sort()
    .slice(-10);
  const chart = days.map((d) => ({
    d,
    g: s.spend.filter((e) => e.data === d).reduce((a, e) => a + e.valor, 0),
    c: s.conversions.filter((e) => e.data === d).reduce((a, e) => a + e.comissao, 0),
  }));
  const max = Math.max(1, ...chart.flatMap((x) => [x.g, x.c]));

  return (
    <>
      <PageHeader title="Resultados" subtitle="Custo x vendas por Sub ID" />
      <div className="card mb-4 flex gap-2 bg-secondary text-sm">
        <Info className="size-5 shrink-0 text-primary" />
        <ul className="grid gap-1">
          <li>
            O relatório de vendas da Shopee de um dia só sai no dia seguinte: o lucro compara o{" "}
            <b>gasto de ontem (D-1)</b> com o relatório gerado <b>hoje</b> (vendas de D-1).
          </li>
          <li>O gasto de hoje serve só para alerta de orçamento.</li>
          <li>
            Um teste = 3 dias fechados. Dia 2 com comissão acumulada menor que o gasto: alerta
            amarelo. Dia 3 em diante: vermelho, “Recomendo pausar”.
          </li>
        </ul>
      </div>

      {rows.length === 0 && (
        <div className="mb-6">
          <Empty
            icon="📊"
            title="Nenhuma campanha ainda"
            text="Crie campanhas para comparar gasto e comissão por Sub ID aqui."
          />
        </div>
      )}
      <div
        className={`mb-6 overflow-x-auto ${rows.length ? "" : "hidden"} rounded-2xl border border-border bg-card`}
      >
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              {["Produto", "Dias", "Gasto", "Cliques", "Comissão", "Lucro", "ROAS", "Status"].map(
                (h) => (
                  <th key={h} className="px-3 py-2">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, r }) => (
              <tr key={c.id} className="border-t border-border">
                <td className="px-3 py-2">
                  <div className="font-semibold">{c.produto}</div>
                  <div className="text-xs text-muted-foreground">
                    {c.subId} · {c.status}
                  </div>
                </td>
                <td className="px-3 py-2">{r.dias}/3</td>
                <td className="px-3 py-2">{brl(r.gasto)}</td>
                <td className="px-3 py-2">{r["cliques"]}</td>
                <td className="px-3 py-2">{brl(r.comissao)}</td>
                <td
                  className={`px-3 py-2 font-semibold ${r.lucro >= 0 ? "text-success" : "text-destructive"}`}
                >
                  {brl(r.lucro)}
                </td>
                <td className="px-3 py-2">{r.roas.toFixed(2).replace(".", ",")}</td>
                <td className="px-3 py-2">
                  <span className={`chip ${ST[r.status][1]}`}>{ST[r.status][0]}</span>
                  {r.status === "pausar" && c.status === "Ativa" && (
                    <Button
                      className="btn btn-danger mt-1 min-h-9 text-xs"
                      disabled={pendingPause === c.id}
                      onClick={async () => {
                        setPendingPause(c.id);
                        try {
                          await requestAction({ data: { id: c.id, acao: "pausar" } });
                          toast.success("Pedido de pausa enviado ao robô");
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Não foi possível pedir a pausa.",
                          );
                        } finally {
                          setPendingPause("");
                        }
                      }}
                    >
                      Solicitar pausa
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="card mb-6">
        <h2 className="mb-3 font-sans text-base font-semibold">Gasto x comissão por dia</h2>
        {chart.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sem dados ainda.</p>
        ) : (
          <>
            <div className="flex h-44 items-end gap-3 overflow-x-auto">
              {chart.map((x) => (
                <div key={x.d} className="flex min-w-12 flex-1 flex-col items-center gap-1">
                  <div className="flex h-36 w-full items-end justify-center gap-1">
                    <div
                      className="w-1/3 rounded-t bg-primary"
                      style={{ height: `${(x.g / max) * 100}%` }}
                      title={brl(x.g)}
                    />
                    <div
                      className="w-1/3 rounded-t bg-success"
                      style={{ height: `${(x.c / max) * 100}%` }}
                      title={brl(x.c)}
                    />
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {fmtDate(x.d).slice(0, 5)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-4 text-xs">
              <span className="flex items-center gap-1">
                <i className="size-3 rounded bg-primary" />
                Gasto
              </span>
              <span className="flex items-center gap-1">
                <i className="size-3 rounded bg-success" />
                Comissão
              </span>
            </div>
          </>
        )}
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        <section className="card grid gap-3">
          <h2 className="font-sans text-base font-semibold">a) Gasto por campanha / Sub ID</h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              value={m.data}
              onChange={(e) => setM({ ...m, data: e.target.value })}
            />
            <select
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              value={m.subId}
              onChange={(e) => setM({ ...m, subId: e.target.value })}
            >
              {s.campaigns.map((c) => (
                <option key={c.id} value={c.subId}>
                  {c.produto}
                </option>
              ))}
            </select>
            <input
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              inputMode="decimal"
              placeholder="Gasto R$"
              value={m.valor}
              onChange={(e) => setM({ ...m, valor: e.target.value })}
            />
            <input
              className="field !h-8 !min-h-8 !py-0 !text-sm"
              inputMode="numeric"
              placeholder="Cliques"
              value={m.cliques}
              onChange={(e) => setM({ ...m, cliques: e.target.value })}
            />
          </div>
          <Button
            className="btn btn-primary"
            disabled={!m.valor}
            onClick={() => {
              upsert("spend", {
                id: uid(),
                data: m.data,
                subId: m.subId,
                valor: parseNum(m.valor),
                cliques: parseNum(m.cliques),
              });
              setM({ ...m, valor: "", cliques: "" });
              toast.success("Gasto lançado");
            }}
          >
            Lançar gasto
          </Button>
          <div className="border-t border-border pt-3 text-sm font-medium">
            Ou importar CSV do Meta · dia do gasto
            <input
              type="date"
              className="field !h-8 !min-h-8 !py-0 !text-sm mt-1"
              value={spendDate}
              onChange={(e) => setSpendDate(e.target.value)}
            />
          </div>
          <CsvImporter
            buttonLabel="Importar gastos"
            targets={[
              {
                key: "sub",
                label: "Sub ID / nome da campanha",
                patterns: [/sub.?id/i, /campanha|campaign/i, /an[uú]ncio|ad name/i],
                required: true,
              },
              {
                key: "valor",
                label: "Valor gasto",
                patterns: [/valor usado|amount spent|gasto|spend|investid/i],
                required: true,
              },
              {
                key: "cliques",
                label: "Cliques",
                patterns: [/cliques no link|link clicks/i, /clique|click/i],
              },
            ]}
            onImport={(rs) => {
              const items = rs
                .filter((r) => r["sub"])
                .map((r) => ({
                  id: uid(),
                  data: spendDate,
                  subId: matchSub(r["sub"] ?? ""),
                  valor: parseNum(r["valor"]),
                  cliques: parseNum(r["cliques"]),
                }));
              upsertMany("spend", items);
              toast.success(`${items.length} gastos importados`);
            }}
          />
        </section>
        <section className="card grid gap-3">
          <h2 className="font-sans text-base font-semibold">b) Conversões Shopee (CSV)</h2>
          <label className="text-sm font-medium">
            Dia das vendas (o relatório de hoje traz as vendas de ontem)
            <input
              type="date"
              className="field !h-8 !min-h-8 !py-0 !text-sm mt-1"
              value={convDate}
              onChange={(e) => setConvDate(e.target.value)}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Importar de novo o mesmo dia substitui as vendas daquele dia.
          </p>
          <CsvImporter
            buttonLabel="Importar vendas"
            targets={[
              { key: "sub", label: "Sub ID", patterns: [/sub_?id1/i, /sub.?id/i], required: true },
              {
                key: "com",
                label: "Comissão",
                patterns: [
                  /comiss[aã]o l[ií]quida do afiliado/i,
                  /comiss[aã]o l[ií]quida/i,
                  /comiss/i,
                  /commission/i,
                ],
                required: true,
              },
            ]}
            onImport={(rs) => {
              const agg = new Map<string, number>();
              rs.forEach((r) => {
                if (!r["sub"]) return;
                const k = matchSub(r["sub"]);
                agg.set(k, (agg.get(k) ?? 0) + parseNum(r["com"]));
              });
              const items = [...agg].map(([subId, comissao]) => ({
                id: uid(),
                data: convDate,
                subId,
                comissao,
              }));
              replaceConversionsForDate(convDate, items);
              toast.success(`${rs.length} pedidos, ${items.length} Sub IDs`);
            }}
          />
        </section>
      </div>

      <section className="mt-6 grid gap-3 md:grid-cols-2">
        <EntryList
          title="Gastos lançados"
          items={s.spend.map((e) => ({
            id: e.id,
            l: `${fmtDate(e.data)} · ${e.subId}`,
            v: `${brl(e.valor)}${e.cliques ? ` · ${e.cliques} cliques` : ""}`,
          }))}
          onDel={(id) => removeItem("spend", id)}
        />
        <EntryList
          title="Comissões importadas"
          items={s.conversions.map((e) => ({
            id: e.id,
            l: `${fmtDate(e.data)} · ${e.subId}`,
            v: brl(e.comissao),
          }))}
          onDel={(id) => removeItem("conversions", id)}
        />
      </section>
    </>
  );
}

function EntryList({
  title,
  items,
  onDel,
}: {
  title: string;
  items: { id: string; l: string; v: string }[];
  onDel: (id: string) => void;
}) {
  return (
    <div className="card">
      <h3 className="mb-2 font-sans text-base font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nada ainda.</p>
      ) : (
        <ul className="grid max-h-72 gap-1 overflow-y-auto text-sm">
          {items.map((i) => (
            <li
              key={i.id}
              className="flex items-center justify-between gap-2 border-b border-border py-1"
            >
              <span className="truncate">{i.l}</span>
              <span className="flex items-center gap-2 font-semibold">
                {i.v}
                <Button
                  className="text-destructive"
                  aria-label="Excluir"
                  onClick={() => onDel(i.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
