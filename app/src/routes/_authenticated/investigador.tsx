import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Trophy, ExternalLink, Plus, Sparkles, Search } from "lucide-react";
import { PageHeader, seo, Empty } from "@/components/kit";
import { CrudList } from "@/components/crud-list";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/v2-ui";
import { useStore } from "@/lib/store";
import { brl, fmtDate, planAccess } from "@/lib/logic";
import type { SharedRow } from "@/lib/v2-types";

export const Route = createFileRoute("/_authenticated/investigador")({
  head: () =>
    seo("Investigador de produto", "Ranking da semana, vídeos em alta e referências para seus achadinhos."),
  component: Investigator,
});

const ALL_NICHES = "Todos";
const NO_NICHE = "Sem categoria";

const nicheOf = (row: SharedRow) => (row.categoria ?? "").trim();

/** "Todos" + distinct non-empty niches, in order of appearance. */
function nicheOptions(rows: SharedRow[]) {
  const seen: string[] = [];
  for (const r of rows) {
    const n = nicheOf(r);
    if (n && !seen.includes(n)) seen.push(n);
  }
  return [ALL_NICHES, ...seen];
}

/** Ranking grouped by niche, in order of appearance; "Sem categoria" last; score-sorted inside. */
function nicheGroups(rows: SharedRow[]) {
  const groups: { niche: string; rows: SharedRow[] }[] = [];
  for (const r of rows) {
    const n = nicheOf(r) || NO_NICHE;
    const found = groups.find((g) => g.niche === n);
    if (found) found.rows.push(r);
    else groups.push({ niche: n, rows: [r] });
  }
  return groups
    .sort((a, b) => (a.niche === NO_NICHE ? 1 : b.niche === NO_NICHE ? -1 : 0))
    .map((g) => ({
      ...g,
      rows: [...g.rows].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
    }));
}

function NicheFilter({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  if (options.length < 2) return null;
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar por nicho">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="tab"
          aria-selected={option === value}
          onClick={() => onChange(option)}
          className={`chip cursor-pointer border ${
            option === value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

const RANKING_COLUMNS: { label: string; numeric?: boolean }[] = [
  { label: "Produto" },
  { label: "Vendidos", numeric: true },
  { label: "Estoque", numeric: true },
  { label: "Nota", numeric: true },
  { label: "Preço", numeric: true },
  { label: "Comissão %", numeric: true },
  { label: "Dias no ar", numeric: true },
  { label: "Score", numeric: true },
  { label: "Semana" },
  { label: "" },
];

function RankingTable({ rows }: { rows: SharedRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-secondary text-left text-xs">
          <tr>
            {RANKING_COLUMNS.map((c, i) => (
              <th
                key={i}
                className={`whitespace-nowrap px-2 py-2 font-semibold ${
                  c.numeric ? "text-right" : ""
                }`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-border">
              <td className="max-w-[32%] px-2 py-1.5 font-semibold">
                <a
                  href={r.shopee_link}
                  target="_blank"
                  rel="noreferrer"
                  className="line-clamp-2 block text-primary"
                >
                  {r.produto} ↗
                </a>
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">{r.vendidos}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{r.estoque}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{r.nota}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{brl(r.preco ?? 0)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{r.comissao_percent}%</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{r.dias}</td>
              <td className="px-2 py-1.5 text-right font-semibold text-success tabular-nums">
                {r.score}
              </td>
              <td className="whitespace-nowrap px-2 py-1.5">{r.week_label}</td>
              <td className="px-2 py-1.5">
                <Button variant="outline" size="sm" asChild>
                  <Link to="/produtos" search={{ produto: r.produto, link: r.shopee_link }}>
                    Criar vídeo
                  </Link>
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Investigator() {
  const s = useStore();
  const [tab, setTab] = useState("Ranking da semana");
  const [niche, setNiche] = useState(ALL_NICHES);
  const ranked = [...s.ranking].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const updated = ranked
    .map((r) => r.updated_at)
    .sort()
    .at(-1);
  const isTrending = tab === "Vídeos em alta";
  const rows = isTrending ? s.trending : s.running;

  // The chosen niche only applies where it exists; otherwise fall back to "Todos".
  const rankingNiches = nicheOptions(ranked);
  const trendingNiches = nicheOptions(s.trending);
  const rankingNiche = rankingNiches.includes(niche) ? niche : ALL_NICHES;
  const trendingNiche = trendingNiches.includes(niche) ? niche : ALL_NICHES;
  const visibleRows = isTrending
    ? trendingNiche === ALL_NICHES
      ? s.trending
      : s.trending.filter((r) => nicheOf(r) === trendingNiche)
    : rows;

  return (
    <>
      <PageHeader
        title="Investigador de produto"
        subtitle="Encontre boas referências e descubra os produtos selecionados para a semana."
      />
      <Tabs
        items={["Ranking da semana", "Vídeos em alta", "Campanhas rodando", "Minhas referências"]}
        value={tab}
        onChange={setTab}
      />
      {tab === "Ranking da semana" && (
        <>
          {!planAccess(s.subscription).audio ? (
            <div className="card flex flex-col items-center gap-3 py-10">
              <Trophy className="text-gold" />
              <h2 className="text-xl">Ranking semanal nos planos Pro, Max e Studio</h2>
              <Button asChild>
                <Link to="/planos">Conhecer planos</Link>
              </Button>
            </div>
          ) : ranked.length ? (
            <>
              <div className="mb-3 flex justify-between text-xs text-muted-foreground">
                <span>{ranked[0]?.week_label}</span>
                <span>Atualizado em {fmtDate(updated).slice(0, 5)}</span>
              </div>
              <NicheFilter options={rankingNiches} value={rankingNiche} onChange={setNiche} />
              {rankingNiche === ALL_NICHES ? (
                nicheGroups(ranked).map((group) => (
                  <section key={group.niche} className="mb-6">
                    <h2 className="mb-2 flex items-baseline gap-2 text-sm font-semibold">
                      {group.niche}
                      <span className="text-xs font-normal text-muted-foreground">
                        {group.rows.length} {group.rows.length === 1 ? "produto" : "produtos"}
                      </span>
                    </h2>
                    <RankingTable rows={group.rows} />
                  </section>
                ))
              ) : (
                <RankingTable rows={ranked.filter((r) => nicheOf(r) === rankingNiche)} />
              )}
            </>
          ) : (
            <Empty
              icon="🏆"
              title="O ranking da semana sai toda segunda"
              text="A seleção ainda não foi publicada. Nenhum dado externo foi importado."
            />
          )}
        </>
      )}
      {(isTrending || tab === "Campanhas rodando") && (
        <>
          {isTrending && (
            <NicheFilter options={trendingNiches} value={trendingNiche} onChange={setNiche} />
          )}
          {visibleRows.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {visibleRows.map((r) => (
                <div key={r.id} className="card">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="line-clamp-2 min-w-0 flex-1 text-base font-semibold">
                      {r.produto}
                    </h2>
                    <span className="chip shrink-0 whitespace-nowrap">{r.dias} dias no ar</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.anunciante} · {r.formato}
                  </p>
                  <p className="my-4 text-sm">{r.gancho}</p>
                  <div className="mb-4 flex gap-3 text-xs text-primary">
                    {r.library_link && (
                      <a href={r.library_link} target="_blank" rel="noreferrer">
                        {r.library_link.trim().toLowerCase().endsWith(".mp4")
                          ? "Ver vídeo ↗"
                          : "Biblioteca de anúncios ↗"}
                      </a>
                    )}
                    {r.shopee_link && (
                      <a href={r.shopee_link} target="_blank" rel="noreferrer">
                        Shopee ↗
                      </a>
                    )}
                  </div>
                  <Button asChild>
                    <Link to="/produtos" search={{ produto: r.produto, link: r.shopee_link }}>
                      <Sparkles />
                      Criar vídeo com este produto
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              icon="🔎"
              title="Seleção em preparação"
              text="As referências serão publicadas pela equipe. A conexão com a biblioteca de anúncios está em breve."
            />
          )}
        </>
      )}
      {tab === "Minhas referências" && (
        <CrudList
          coll="refs"
          items={[...s.refs].sort((a, b) => b.dias - a.dias)}
          title="Minhas referências"
          subtitle="Guarde e compare os anúncios que você encontrou."
          blank={{
            produto: "",
            anunciante: "",
            inicio: "",
            dias: 0,
            gancho: "",
            texto: "",
            cta: "Comprar agora",
            formato: "UGC 9:16",
            oferta: "",
            observacao: "",
          }}
          fields={[
            { key: "produto", label: "Produto" },
            { key: "anunciante", label: "Anunciante" },
            { key: "inicio", label: "Início", type: "date" },
            { key: "dias", label: "Dias no ar", type: "number" },
            { key: "gancho", label: "Gancho" },
            { key: "texto", label: "Texto", type: "textarea" },
            { key: "cta", label: "CTA" },
            { key: "formato", label: "Formato" },
            { key: "oferta", label: "Oferta" },
            { key: "observacao", label: "Observação", type: "textarea" },
          ]}
          render={(r) => (
            <>
              <h3 className="font-semibold">{r.produto}</h3>
              <p className="text-xs text-muted-foreground">
                {r.anunciante} · {r.dias} dias
              </p>
              <p className="mt-3 text-sm">{r.gancho}</p>
              <p className="mt-2 text-xs text-muted-foreground">{r.texto}</p>
              <div className="mt-3 flex gap-2">
                <span className="chip">{r.formato}</span>
                <span className="chip">{r.cta}</span>
              </div>
            </>
          )}
        />
      )}
      <section className="mt-7 rounded-xl border border-gold/30 bg-secondary p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <Trophy className="size-5 text-gold" />
          Padrão dos vencedores
        </h2>
        <div className="grid gap-2 text-sm text-muted-foreground md:grid-cols-2">
          <p>Vídeo UGC vertical de 14 a 24s</p>
          <p>Link direto da Shopee</p>
          <p>Botão “Comprar agora”</p>
          <p>Texto abre com “AMIGA” ou exclamação</p>
          <p>3 a 5 benefícios com ✅</p>
          <p>Prova social e preço baixo</p>
        </div>
      </section>
    </>
  );
}
