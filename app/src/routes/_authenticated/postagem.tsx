import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Save, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, seo } from "@/components/kit";
import { PostingCard } from "@/components/posting-card";
import { PostingSelection } from "@/components/posting-selection";
import { Button } from "@/components/ui/button";
import { Tabs, Toggle } from "@/components/v2-ui";
import { useStore } from "@/lib/store";
import { postingSections, toggleHour, validTime, postCaption, DEFAULT_TEMPLATE, automaticPostingChoice } from "@/lib/logic";
import { saveRow } from "@/lib/v2-data";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/_authenticated/postagem")({
  head: () => seo("Postagem", "Prepare legendas, escolha quando postar e acompanhe os agendamentos e Reels confirmados pelo robô."),
  component: Posting,
});
function Posting() {
  const s = useStore();
  const [tab, setTab] = useState("Fila de postagem");
  const [custom, setCustom] = useState("");
  const [template, setTemplate] = useState(s.settings.legendaTemplate);
  const [busy, setBusy] = useState(false);
  const connected = !!s.profile.zernioAccountId;
  const sections = postingSections(s.products);
  async function settings(values: object) {
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error("Entre na sua conta para salvar.");
      await saveRow("configuracoes", { user_id: data.user.id, ...values });
      toast.success("Configuração salva.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
    finally { setBusy(false); }
  }
  function hour(value: string) {
    const horarios = toggleHour(s.settings.horarios, value);
    if (!horarios.length) { toast.error("Mantenha pelo menos um horário."); return; }
    void settings({ horarios });
  }
  const lists = tab === "Postados" ? [{ title: "Postados", products: sections.posted, ready: false }] : [{ title: "Prontos para postar", products: sections.ready, ready: true }, { title: "Agendados", products: sections.scheduled, ready: false }];
  return <>
    <PageHeader title="Postagem" />
    <Tabs items={["Fila de postagem", "Postados", "Legendas"]} value={tab} onChange={setTab} />
    {tab === "Fila de postagem" && <section className="mb-8 border-b border-border pb-6">
      <h2 className="section-title">Seus horários</h2>
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">{Array.from({ length: 24 }, (_, i) => { const h = `${String(i).padStart(2, "0")}:00`; return <Button key={h} size="sm" disabled={busy} aria-pressed={s.settings.horarios.includes(h)} variant={s.settings.horarios.includes(h) ? "default" : "outline"} onClick={() => hour(h)}>{String(i).padStart(2, "0")}h</Button>; })}</div>
      <div className="mt-3 flex flex-wrap gap-2">{s.settings.horarios.filter((h) => !h.endsWith(":00")).map((h) => <Button key={h} size="sm" variant="outline" disabled={busy} onClick={() => hour(h)} title="Remover horário">{h} ×</Button>)}</div>
      <div className="mt-3 flex flex-wrap gap-2"><input aria-label="Horário personalizado" type="time" className="field max-w-40" value={custom} onChange={(e) => setCustom(e.target.value)} /><Button variant="outline" disabled={busy} onClick={() => { if (!validTime(custom)) { toast.error("Escolha um horário válido."); return; } void settings({ horarios: [...new Set([...s.settings.horarios, custom])].sort() }); setCustom(""); }}><Plus />Adicionar horário</Button></div>
      <Toggle label="Postagem automática" checked={s.settings.automaticPosting ?? false} disabled={busy || !connected} onChange={(enabled) => { void settings({ automatic_posting: automaticPostingChoice(enabled, s.profile.zernioAccountId) }); }} />
      {!connected && <Link to="/conectar-contas" className="text-sm text-primary">Conectar Instagram para ativar a postagem automática</Link>}
    </section>}
    {tab === "Fila de postagem" && <PostingSelection />}
    {tab === "Legendas" ? <section className="max-w-3xl">
      <h2 className="section-title">Modelo da legenda</h2>
      <label className="grid gap-2 text-sm">{"{PALAVRA-CHAVE} · {HASHTAGS}"}<textarea aria-label="Modelo da legenda" className="field min-h-64" value={template} onChange={(e) => setTemplate(e.target.value)} /></label>
      <Button className="mt-3" disabled={busy || !template.trim()} onClick={() => void settings({ legenda_template: template.trim() })}><Save />Salvar modelo</Button>
      <h3 className="mb-3 mt-6 font-semibold">Exemplo</h3><p className="whitespace-pre-wrap break-words text-sm">{postCaption("BLUSA", "#blusa #modafeminina #shopee #achadinhos #look", template || DEFAULT_TEMPLATE)}</p>
    </section> : lists.map(({ title, products, ready }) => <section key={title} className="mb-8 border-b border-border pb-8"><h2 className="section-title">{title} <span className="text-sm text-muted-foreground">{products.length}</span></h2>{products.length ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{products.map((product) => <PostingCard key={product.id} product={product} ready={ready} />)}</div> : <p className="text-sm text-muted-foreground">Nenhum produto nesta etapa.</p>}</section>)}
  </>;
}
