import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, AlertTriangle, CheckCircle2, CalendarClock, Plus } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import { PageHeader, Stat, seo } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { shopeeCredentialQuery } from "@/lib/shopee.functions";
import {
  approvalQueue,
  assignSlots,
  brl,
  fmtSlot,
  spNow,
  upcomingSlots,
  periodReport,
  type Period,
  onboardingSteps,
} from "@/lib/logic";
import { buildAlerts } from "@/lib/alerts";
export const Route = createFileRoute("/_authenticated/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopeeCredentialQuery(context.user.id)),
  head: () => seo("Início", "Gasto, comissão, lucro e vídeos: acompanhe sua operação de afiliada."),
  component: Index,
});
function Index() {
  const s = useStore();
  const { user } = Route.useRouteContext();
  const shopee = useSuspenseQuery(shopeeCredentialQuery(user.id));
  const steps = onboardingSteps(s, shopee.data.connected);
  const completed = steps.filter((step) => step.done).length;
  const [period, setPeriod] = useState<Period>("Ontem");
  const now = spNow();
  const report = periodReport(s.spend, s.conversions, period, now.date);
  const queue = approvalQueue(s.products, s.jobs);
  const assigned = assignSlots(queue, now.stamp, s.settings.horarios);
  const alerts = buildAlerts(s);
  const groups = [
    {
      name: "Aprovados",
      hint: "Na fila para postar",
      items: queue,
      tone: "bg-success-soft text-success",
    },
    {
      name: "Aguardando sua aprovação",
      hint: "Prévia pronta",
      items: s.products.filter(
        (p) =>
          p.etapa !== "Aprovado" &&
          p.etapa !== "Postado" &&
          (p.pipeline === "Prévia sem voz" ||
            p.pipeline === "Prévia final" ||
            p.etapa === "Editado"),
      ),
      tone: "bg-warning-soft text-warning",
    },
    {
      name: "Em edição",
      hint: "Na fila ou em produção",
      items: s.products.filter((p) =>
        ["Na fila de edição", "Em edição", "Dublagem"].includes(p.pipeline ?? ""),
      ),
      tone: "bg-secondary text-primary",
    },
    {
      name: "Com erro",
      hint: "Precisam de atenção",
      items: s.products.filter((p) => p.pipeline === "Erro"),
      tone: "bg-danger-soft text-destructive",
    },
    {
      name: "Postados hoje",
      hint: "Publicados no Instagram",
      items: s.products.filter((p) =>
        s.posts.some((post) => post.produtoId === p.id && post.horario.startsWith(now.date)),
      ),
      tone: "bg-muted text-muted-foreground",
    },
  ];
  const name = (sub: string) => s.products.find((p) => p.subId === sub)?.nome ?? sub;
  return (
    <>
      <PageHeader
        title={`Olá${s.profile.nome ? ", " + s.profile.nome.split(" ")[0] : ""}. Bora vender!`}
        subtitle="Acompanhe seu lucro, seus vídeos e o próximo passo da sua operação."
        action={
          <Button asChild>
            <Link to="/produtos">
              <Plus />
              Novo produto
            </Link>
          </Button>
        }
      />
      {completed < 6 && <section className="card mb-6 min-w-0 !p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="min-w-0 font-sans text-base font-semibold">Comece em 10 minutos</h2>
          <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-muted-foreground">{completed} de 6</span>
        </div>
        <Progress value={completed / 6 * 100} aria-label="Progresso dos primeiros passos" />
        <div className="mt-4 grid min-w-0 gap-3 md:grid-cols-2">
          {steps.map((step) => <div key={step.title} className="flex min-w-0 items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{step.title}</p>
              <p className={`mt-0.5 text-xs ${step.done ? "text-success" : "text-muted-foreground"}`}>{step.done ? "✓ feito" : "pendente"}</p>
            </div>
            <Button asChild size="sm" variant="outline" className="shrink-0"><Link to={step.to}>Abrir<ArrowUpRight className="size-3" /></Link></Button>
          </div>)}
        </div>
      </section>}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          Resultados de dias fechados · São Paulo
        </span>
        <div className="flex rounded-lg border border-border bg-card p-1">
          {(["Ontem", "Semana", "Mês", "Todo o período"] as Period[]).map((p) => (
            <Button
              key={p}
              size="sm"
              variant={period === p ? "default" : "ghost"}
              onClick={() => setPeriod(p)}
            >
              {p}
            </Button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Gasto" value={brl(report.gasto)} />
        <Stat label="Comissão" value={brl(report.comissao)} />
        <Stat
          label="Lucro/prejuízo"
          value={brl(report.lucro)}
          tone={report.lucro >= 0 ? "good" : "bad"}
        />
        <Stat label="ROAS" value={report.roas.toFixed(2).replace(".", ",") + "×"} />
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-semibold">Gasto vs. comissão</h2>
            <div className="flex gap-3 text-[10px]">
              <span className="text-primary">● Gasto</span>
              <span className="text-success">● Comissão</span>
            </div>
          </div>
          <div className="h-56">
            {report.daily.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report.daily}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="data" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={40} />
                  <Tooltip formatter={(v) => brl(Number(v))} />
                  <Area
                    name="Gasto"
                    type="monotone"
                    dataKey="gasto"
                    stroke="var(--primary)"
                    fill="var(--primary)"
                    fillOpacity={0.08}
                  />
                  <Area
                    name="Comissão"
                    type="monotone"
                    dataKey="comissao"
                    stroke="var(--success)"
                    fill="var(--success)"
                    fillOpacity={0.06}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                <ArrowUpRight className="size-8 text-gold" />
                <p>Seu lucro começa com o primeiro registro.</p>
                <Button variant="link" asChild>
                  <Link to="/campanhas">Lançar gastos e importar comissões</Link>
                </Button>
              </div>
            )}
          </div>
        </section>
        <section className="card lg:col-span-2">
          <h2 className="mb-4 font-semibold">Lucro por produto</h2>
          {report.products.length ? (
            <>
              {[
                ["Top 5", report.products.slice(0, 5)],
                ["Bottom 5", [...report.products].reverse().slice(0, 5)],
              ].map(([label, rows]) => (
                <div key={String(label)}>
                  <p className="text-xs text-muted-foreground">{String(label)}</p>
                  <div className="h-36">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={(rows as typeof report.products).map((r) => ({
                          ...r,
                          nome: name(r.subId),
                        }))}
                      >
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="nome" width={90} tick={{ fontSize: 9 }} />
                        <Tooltip formatter={(v) => brl(Number(v))} />
                        <Bar
                          dataKey="lucro"
                          fill={label === "Top 5" ? "var(--success)" : "var(--primary)"}
                          radius={3}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ))}
            </>
          ) : (
            <div className="grid h-56 place-items-center text-sm text-muted-foreground">
              Nenhum resultado no período.
            </div>
          )}
        </section>
      </div>
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Monitor de postagem</h2>
          <Link to="/postagem" className="flex items-center gap-1 text-xs font-medium text-primary">
            Ver fila
            <ArrowUpRight className="size-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {groups.map((g) => (
            <div key={g.name} className="card">
              <span
                className={`inline-grid size-9 place-items-center rounded-lg text-lg font-semibold ${g.tone}`}
              >
                {g.items.length}
              </span>
              <h3 className="mt-3 font-sans text-xs font-semibold">{g.name}</h3>
              <p className="mt-1 text-[10px] text-muted-foreground">{g.hint}</p>
              {g.items.map((p) => (
                <Link
                  key={p.id}
                  to="/produtos/$id"
                  params={{ id: p.id }}
                  className="mt-2 block truncate text-[11px] text-primary"
                >
                  {p.nome}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </section>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="section-title">Próximas postagens</h2>
          <div className="grid gap-2">
            {upcomingSlots(now.stamp, s.settings.horarios, 3).map((slot) => (
              <div key={slot} className="card flex items-center gap-3">
                <CalendarClock className="size-5 text-gold" />
                <span className="text-sm font-semibold">{fmtSlot(slot, now.date)}</span>
                <span className="ml-auto truncate text-xs text-muted-foreground">
                  {assigned.find((a) => a.slot === slot)?.item.nome ?? "Horário livre"}
                </span>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2 className="section-title">Alertas (campanhas)</h2>
          {alerts.length ? (
            alerts.map((a, i) => (
              <Link
                key={i}
                to="/campanhas"
                className={`mb-2 flex gap-3 rounded-xl p-4 text-sm ${a.level === "red" ? "bg-danger-soft" : "bg-warning-soft"}`}
              >
                <AlertTriangle className="size-5 shrink-0" />
                {a.text}
              </Link>
            ))
          ) : (
            <div className="card flex items-center gap-3 text-sm text-muted-foreground">
              <CheckCircle2 className="size-5 text-success" />
              Nenhum alerta de campanha no momento.
            </div>
          )}
        </section>
      </div>
    </>
  );
}
