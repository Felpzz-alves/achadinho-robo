import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Cable,
  Search,
  Link2,
  Upload,
  WandSparkles,
  CheckCircle2,
  Instagram,
  Megaphone,
  ChartNoAxesCombined,
  Play,
  ArrowRight,
} from "lucide-react";
import { PageHeader, seo } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
export const Route = createFileRoute("/_authenticated/como-funciona")({
  head: () =>
    seo("Como funciona", "Do primeiro achadinho ao acompanhamento de lucro: conheça seu caminho."),
  component: Tutorial,
});
const STEPS = [
  {
    icon: Cable,
    title: "Conectar contas",
    text: "Prepare Instagram, anúncios, voz e seus links de afiliada.",
    to: "/conectar-contas",
  },
  {
    icon: Search,
    title: "Investigar produtos em alta",
    text: "Consulte o ranking e guarde boas referências.",
    to: "/investigador",
  },
  {
    icon: Link2,
    title: "Pegar link de afiliado na Shopee",
    text: "Copie seu link no portal Shopee Afiliados e defina o Sub ID.",
    to: "/produtos",
  },
  {
    icon: Upload,
    title: "Subir vídeo bruto",
    text: "Envie o vídeo do produto para sua área privada.",
    to: "/produtos",
  },
  {
    icon: WandSparkles,
    title: "Escolher estilo e dublagem",
    text: "Selecione o gancho visual, o roteiro e a voz.",
    to: "/produtos",
  },
  {
    icon: CheckCircle2,
    title: "Aprovar prévia",
    text: "Confira a prévia final em Pendentes e aprove um ou vários vídeos para postagem.",
    to: "/produtos",
  },
  {
    icon: Instagram,
    title: "Postagem automática no Instagram",
    text: "Escolha os vídeos aprovados e envie ao robô para publicar agora ou nos seus horários.",
    to: "/postagem",
  },
  {
    icon: Megaphone,
    title: "Campanha criada no Meta",
    text: "Preencha o formulário com seu link de afiliado e Sub ID. O robô cria a campanha no Meta.",
    to: "/campanhas",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Acompanhar lucro e pausar",
    text: "Compare gasto e comissão, sem decidir no escuro.",
    to: "/campanhas",
  },
] as const;
function Tutorial() {
  const s = useStore();
  const url =
    typeof s.appSettings["demo_video_url"] === "string" ? s.appSettings["demo_video_url"] : "";
  return (
    <>
      <PageHeader
        title="Como funciona"
        subtitle="Do achadinho ao lucro: um caminho simples para organizar sua operação."
      />
      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Vídeo de demonstração</h2>
        {url ? (
          <video
            src={url}
            controls
            className="aspect-video max-h-96 w-full rounded-xl bg-sidebar"
          />
        ) : (
          <div className="flex aspect-video max-h-72 flex-col items-center justify-center gap-3 rounded-xl bg-sidebar text-sidebar-foreground">
            <span className="grid size-14 place-items-center rounded-full border border-sidebar-border">
              <Play className="size-5 text-gold" />
            </span>
            <p className="font-display text-xl">Vídeo de demonstração</p>
            <p className="text-xs text-sidebar-foreground/60">
              Demonstração ainda não cadastrada
            </p>
          </div>
        )}
      </section>
      <div className="mb-8 grid gap-5 md:grid-cols-2">
        <section className="border-l-2 border-destructive pl-5">
          <h2 className="mb-3 text-xl">A dor</h2>
          <ul className="grid gap-2 text-sm text-muted-foreground">
            <li>Horas editando cada vídeo.</li>
            <li>Legenda rejeitada pela Meta.</li>
            <li>Campanha no escuro, sem saber o que dá lucro.</li>
          </ul>
        </section>
        <section className="border-l-2 border-success pl-5">
          <h2 className="mb-3 text-xl">A solução</h2>
          <ul className="grid gap-2 text-sm text-muted-foreground">
            <li>Edição padrão e uma identidade consistente.</li>
            <li>A legenda certa para cada destino.</li>
            <li>Campanhas pelo robô e acompanhamento de lucro por produto.</li>
          </ul>
        </section>
      </div>
      <h2 className="section-title">Sua jornada, passo a passo</h2>
      <div className="grid gap-0">
        {STEPS.map((step, i) => (
          <div key={step.title}>
            <div className="card grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                <step.icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase text-gold">
                  Passo {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-1 font-sans text-sm font-semibold">{step.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{step.text}</p>
              </div>
              <Button variant="outline" size="sm" className="col-start-2 w-fit sm:col-start-auto" asChild>
                <Link to={step.to} search={step.title === "Aprovar prévia" ? { tab: "Pendentes" } : step.title === "Subir vídeo bruto" ? { tab: "Brutos" } : step.title === "Escolher estilo e dublagem" ? { tab: "Edição" } : {}}>
                  Ir para
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            {i < STEPS.length - 1 && <div className="ml-9 h-6 border-l border-gold" />}
          </div>
        ))}
      </div>
    </>
  );
}
