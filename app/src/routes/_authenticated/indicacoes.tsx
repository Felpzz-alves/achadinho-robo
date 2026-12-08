import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, seo } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { getReferralDashboard } from "@/lib/referrals.functions";
import { referralCommission } from "@/lib/referrals";
import { brl, fmtDate } from "@/lib/logic";
const referralQuery = (userId: string) => queryOptions({ queryKey: ["referrals", userId], queryFn: () => getReferralDashboard() });
export const Route = createFileRoute("/_authenticated/indicacoes")({
  head: () => seo("Indique e ganhe", "Compartilhe a Central de Achadinhos e acompanhe suas indicações e comissão recorrente estimada."),
  loader: ({ context }) => context.queryClient.ensureQueryData(referralQuery(context.user.id)),
  component: Referrals,
});
function Referrals() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(referralQuery(user.id));
  const [site, setSite] = useState("");
  useEffect(() => { setSite(window.location.origin); }, []);
  const link = site ? `${site}/login?cadastro=true&ref=${encodeURIComponent(data.code)}` : "";
  return <>
    <PageHeader title="Indique e ganhe" subtitle="Ganhe 25% de comissão recorrente enquanto seus indicados mantiverem um plano pago." />
    <section className="mb-4 border-y border-border py-4">
      <label htmlFor="referral-link" className="font-sans text-xs text-muted-foreground">Seu link de indicação</label>
      <div className="mt-2 flex min-w-0 gap-2">
        <input id="referral-link" className="field !h-8 !min-h-8 !py-0 !text-sm min-w-0 flex-1" value={link} readOnly />
        <Button size="sm" className="shrink-0" disabled={!link} onClick={async () => { try { await navigator.clipboard.writeText(link); toast.success("Link copiado"); } catch { toast.error("Não foi possível copiar o link."); } }}><Copy className="size-3.5" />Copiar</Button>
      </div>
    </section>
    <div className="mb-4 max-w-sm rounded-lg border border-border bg-card p-4">
      <p className="font-sans text-xs text-muted-foreground">Comissão estimada do mês</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{brl(referralCommission(data.rows))}</p>
    </div>
    <p className="mb-4 text-xs text-muted-foreground">Pagamentos de comissão são feitos manualmente pelo Central de Achadinhos.</p>
    <h2 className="mb-3 font-sans text-base font-semibold">Suas indicações</h2>
    <div className="max-w-full overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border text-xs text-muted-foreground"><tr>{["Nome", "Plano", "Status", "Data"].map((label) => <th key={label} className="whitespace-nowrap px-3 py-2 font-medium">{label}</th>)}</tr></thead>
        <tbody>{data.rows.map((row, index) => <tr key={`${row.data}-${index}`} className="border-b border-border"><td className="px-3 py-2"><span className="line-clamp-2">{row.nome}</span></td><td className="whitespace-nowrap px-3 py-2">{row.plano || "—"}</td><td className="px-3 py-2"><span className={`shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-xs ${row.status === "Ativo" ? "bg-success-soft text-success" : "bg-muted text-muted-foreground"}`}>{row.status}</span></td><td className="whitespace-nowrap px-3 py-2 tabular-nums">{fmtDate(row.data)}</td></tr>)}</tbody>
      </table>
    </div>
    {!data.rows.length && <p className="py-5 text-sm text-muted-foreground">Nenhuma indicação ainda.</p>}
  </>;
}