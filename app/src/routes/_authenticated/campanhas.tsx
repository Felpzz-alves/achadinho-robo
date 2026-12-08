import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { RefreshCw, Info } from "lucide-react";
import { seo } from "@/components/kit";
import { Tabs } from "@/components/v2-ui";
import { Button } from "@/components/ui/button";
import { SalesAnalysis } from "@/components/campaign-sales";
import { CampaignManager } from "@/components/campaign-manager";
import { CampaignResults } from "@/components/campaign-results";
import { CampaignForm } from "@/components/campaign-form";
import { campaignQueryOptions } from "@/lib/campaign-queries";
import { refreshData } from "@/lib/v2-data";
export const Route = createFileRoute("/_authenticated/campanhas")({
  head: () =>
    seo(
      "Campanhas e análise de vendas",
      "Analise vendas, cookies, comissões e lucro Shopee; envie pedidos de campanhas Meta ao seu robô.",
    ),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(campaignQueryOptions(context.user.id)),
  component: Campanhas,
});
function Campanhas() {
  const { user } = Route.useRouteContext();
  const [tab, setTab] = useState("Análise de vendas");
  const query = useSuspenseQuery({
    ...campaignQueryOptions(user.id),
    refetchInterval: (q) =>
      q.state.data?.campaigns.some(
        (c) => ["pedido", "criando", "em_revisao"].includes(c.status) || !!c.acao,
      )
        ? 15000
        : false,
  });
  async function refresh() {
    const result = await query.refetch();
    await refreshData();
    return result;
  }
  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-bold md:text-3xl">Campanhas</h1>
        <p className="mt-1 flex max-w-prose items-start gap-1.5 text-xs text-muted-foreground lg:max-w-none">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>Importante: use o mesmo Sub ID no link de afiliado da Shopee e no link do anúncio no Meta. Se forem diferentes, as vendas não cruzam com a campanha.</span>
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Vendas, comissões e anúncios da sua operação.</p>
          <Button variant="outline" disabled={query.isFetching} onClick={() => void refresh()}>
            <RefreshCw className={`size-4 ${query.isFetching ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </header>
      <Tabs items={["Análise de vendas", "Minhas campanhas"]} value={tab} onChange={setTab} />
      {tab === "Análise de vendas" ? (
        <>
          <SalesAnalysis data={query.data} refresh={refresh} />
          <details className="mt-6 border-t border-border py-4">
            <summary className="cursor-pointer text-sm text-muted-foreground">
              Relatórios anteriores
            </summary>
            <div className="mt-4">
              <CampaignResults />
            </div>
          </details>
        </>
      ) : (
        <>
          <CampaignManager data={query.data} refresh={refresh} />
          <details className="mt-6 border-t border-border py-4">
            <summary className="cursor-pointer text-sm text-muted-foreground">
              Formulário de campanha salvo
            </summary>
            <div className="mt-4">
              <CampaignForm />
            </div>
          </details>
        </>
      )}
    </>
  );
}
