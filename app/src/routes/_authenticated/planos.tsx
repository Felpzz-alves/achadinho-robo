import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Crown, Check, Sparkles, RefreshCw, ExternalLink, ShieldCheck } from "lucide-react";
import { PageHeader, seo } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { loadForUser, useStore } from "@/lib/store";
import { brl, fmtDate, planAccess } from "@/lib/logic";
import { BILLING_PERIODS, PLAN_CATALOG, planPrice } from "@/lib/plans";
import { getBilling } from "@/lib/billing.functions";
import { checkoutUrl, type PaymentPeriod } from "@/lib/billing-rules";

const billingQuery = (userId: string) => queryOptions({ queryKey: ["billing", userId], queryFn: () => getBilling(), staleTime: 60000 });
export const Route = createFileRoute("/_authenticated/planos")({
  head: () => seo("Planos", "Básico, Pro, Max e Studio: assinaturas mensal, semestral e anual pela Kiwify para sua central de achadinhos."),
  loader: ({ context }) => context.queryClient.ensureQueryData(billingQuery(context.user.id)),
  component: Plans,
});

const PERIOD_NOTE: Record<PaymentPeriod, string> = { Mensal: "Cobrança mensal", Semestral: "15% off · cobrança a cada 6 meses", Anual: "25% off · cobrança anual" };

function Plans() {
  const s = useStore();
  const { user } = Route.useRouteContext();
  const { data: billing } = useSuspenseQuery(billingQuery(user.id));
  const a = planAccess(s.subscription);
  const [period, setPeriod] = useState<PaymentPeriod>("Mensal");
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState("");
  const viaKiwify = s.subscription?.billing_source === "kiwify";
  async function verify() {
    if (checking) return;
    setChecking(true);
    try {
      await loadForUser(user.id, user.email ?? "");
      setNotice("Assinatura atualizada. Se você acabou de pagar e o plano não mudou, espere 1 minuto e confira de novo.");
    } finally { setChecking(false); }
  }
  return (
    <>
      <PageHeader title={a.active ? "Planos" : "Escolha um plano"} subtitle="Escolha o ritmo ideal para a sua operação de achadinhos." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
        <div className="flex min-w-0 items-center gap-3">
          <Crown className="shrink-0 text-gold" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Seu plano: {s.subscription?.plan ?? "Pro"}{s.subscription?.status === "trial" ? " · Teste gratuito" : ""}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {s.subscription?.sem_limite ? "Sem limite · sem cobrança" : s.subscription?.status === "trial" ? "Teste até " + fmtDate(s.subscription.trial_ends_at) : s.subscription?.status === "canceled" ? "Assinatura cancelada" : s.subscription?.status === "past_due" ? "Pagamento atrasado na Kiwify" : a.active ? "Acesso ativo" : "Acesso encerrado"}
              {" · "}{Number.isFinite(a.limit) ? `${a.used}/${a.limit} vídeos ${a.periodLabel}` : `Sem limite · ${a.used} vídeos ${a.periodLabel}`}
              {s.subscription?.current_period_end && !s.subscription.sem_limite && <span className="mt-1 block">Acesso liberado até {fmtDate(s.subscription.current_period_end)}</span>}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip shrink-0 whitespace-nowrap">Pagamento pela Kiwify</span>
          {viaKiwify && <Button size="sm" variant="outline" asChild><a href={billing.portal} target="_blank" rel="noreferrer"><ExternalLink className="size-4" />Gerenciar assinatura</a></Button>}
          <Button size="sm" variant="ghost" disabled={checking} onClick={() => void verify()}><RefreshCw className={`size-4 ${checking ? "animate-spin" : ""}`} />Já paguei</Button>
        </div>
      </div>
      <div role="group" aria-label="Período do plano" className="mb-5 inline-flex max-w-full gap-1 rounded-lg border border-border bg-muted p-1">
        {BILLING_PERIODS.map((value) => (
          <Button key={value} size="sm" variant={period === value ? "default" : "ghost"} aria-pressed={period === value} onClick={() => setPeriod(value)}>{value}</Button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {PLAN_CATALOG.map((plan) => {
          const { price, total } = planPrice(plan.price, period, plan.name);
          const link = billing.links[`${plan.name}|${period}`];
          const current = viaKiwify && s.subscription?.plan === plan.name && a.active;
          return (
            <article key={plan.name} className={`relative flex min-w-0 flex-col rounded-lg border bg-card p-4 ${plan.name === "Pro" ? "border-primary ring-1 ring-primary" : "border-border"}`}>
              {plan.name === "Pro" && <span className="absolute -top-3 left-4 shrink-0 whitespace-nowrap rounded bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">Mais escolhido</span>}
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-sans text-base font-semibold">{plan.name}</h2>
                {plan.name === "Max" || plan.name === "Studio" ? <Crown className="size-4 shrink-0 text-gold" /> : <Sparkles className="size-4 shrink-0 text-primary" />}
              </div>
              <p className="mt-2 min-h-8 text-xs text-muted-foreground">{plan.subtitle}</p>
              <div className="my-4">
                <div className="flex flex-wrap items-baseline gap-1"><strong className="text-2xl tabular-nums">{brl(price)}</strong><span className="whitespace-nowrap text-xs text-muted-foreground">/mês</span></div>
                <p className="mt-1 min-h-8 text-xs tabular-nums text-muted-foreground">{period === "Mensal" ? PERIOD_NOTE.Mensal : `${brl(total)} · ${PERIOD_NOTE[period]}`}</p>
              </div>
              <ul className="mb-4 grid flex-1 content-start gap-2">
                {plan.features.map((feature) => <li key={feature} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 size-4 shrink-0 text-success" /><span className="min-w-0">{feature}</span></li>)}
              </ul>
              {plan.name === "Studio" && period === "Anual" && <span className="mb-3 self-start shrink-0 whitespace-nowrap rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">No anual, pelo preço do Max</span>}
              <p className="mb-3 text-xs text-muted-foreground">Cartão, Pix ou boleto · 3 dias grátis</p>
              {current ? <Button size="sm" variant="outline" disabled>Seu plano atual</Button>
                : link && !s.subscription?.sem_limite ? <Button size="sm" variant={plan.name === "Pro" ? "default" : "outline"} asChild><a href={checkoutUrl(link, user.email ?? "")} target="_blank" rel="noreferrer">Assinar {plan.name}</a></Button>
                : <Button size="sm" variant="outline" disabled>{s.subscription?.sem_limite ? "Conta sem limite" : "Em breve"}</Button>}
            </article>
          );
        })}
      </div>
      <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" /><span>O pagamento é feito na Kiwify. Use o mesmo e-mail da sua conta ({user.email}) e o plano é liberado aqui sozinho logo depois da confirmação. Cancelamentos e reembolsos também são feitos pela Kiwify.</span></p>
      {notice && <p role="status" className="mt-2 break-words text-sm text-muted-foreground">{notice}</p>}
    </>
  );
}
