import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, ListPlus, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { MediaPlayer } from "@/components/v2-ui";
import { useStore } from "@/lib/store";
import { batchPostingChoices, postingCaption, selectablePostingVideos } from "@/lib/logic";
import { refreshData } from "@/lib/v2-data";
import { supabase } from "@/integrations/supabase/client";

export function PostingSelection() {
  const s = useStore();
  const videos = selectablePostingVideos(s.products);
  const [selected, setSelected] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const chosen = videos.filter((p) => selected.includes(p.id));
  const connected = !!s.profile.zernioAccountId;
  const all = videos.length > 0 && chosen.length === videos.length;

  async function submit(mode: "fila" | "agora" | "agendado") {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    let saved = 0;
    try {
      const localDate = date ? new Date(`${date}T00:00:00`) : undefined;
      if (localDate && Number.isNaN(localDate.getTime())) throw new Error("Escolha uma data válida.");
      const choices = batchPostingChoices(chosen.length, mode, connected, s.settings.horarios, localDate, time);
      if (mode === "fila" && !s.settings.horarios.length) throw new Error("Escolha seus horários antes de colocar na fila.");
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Entre na sua conta para salvar.");
      for (const [index, product] of chosen.entries()) {
        const choice = choices[index];
        if (!choice) throw new Error("Não foi possível preparar os horários.");
        const { data, error } = await supabase.from("produtos")
          .update({ ...choice, legenda: product.legenda?.trim() || postingCaption(product, s.settings.legendaTemplate) })
          .eq("id", product.id).eq("user_id", auth.user.id)
          .in("modo_postagem", ["", "manual"])
          .or("zernio_post_id.is.null,zernio_post_id.eq.").select("id");
        if (error) throw new Error("Não foi possível salvar a seleção. Tente novamente.");
        if (!data?.length) throw new Error("Um vídeo mudou de etapa. Atualize sua seleção.");
        saved++;
      }
      setSelected([]);
      setScheduling(false);
      toast.success(`${saved} vídeo(s) enviados para ${mode === "fila" ? "a fila" : mode === "agora" ? "postar agora" : "agendamento"}.`);
    } catch (e) {
      toast.error(`${saved ? `${saved} vídeo(s) já salvos. ` : ""}${e instanceof Error ? e.message : "Não foi possível salvar."}`);
    } finally {
      try { await refreshData(); } catch { toast.error("Recarregue a página para ver as escolhas salvas."); }
      sending.current = false;
      setBusy(false);
    }
  }

  return <section className="mb-8 border-b border-border pb-8">
    <h2 className="section-title">Selecione os vídeos para postagem</h2>
    {!videos.length ? <p className="text-sm text-muted-foreground">Nenhum vídeo disponível para seleção.</p> : <>
      <label className="mb-4 flex items-center gap-2 text-sm"><Checkbox checked={all ? true : chosen.length ? "indeterminate" : false} disabled={busy} onCheckedChange={(checked) => setSelected(checked === true ? videos.map((p) => p.id) : [])} />Selecionar todos <span className="text-muted-foreground">· {chosen.length} selecionados</span></label>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {videos.map((p) => <article key={p.id} className="min-w-0 rounded-lg border border-border p-2">
          <MediaPlayer path={p.finalPath ?? ""} portrait ownerOnly />
          <label className="mt-3 flex items-start gap-2 break-words text-sm"><Checkbox disabled={busy} checked={selected.includes(p.id)} onCheckedChange={(checked) => setSelected((ids) => checked === true ? [...new Set([...ids, p.id])] : ids.filter((id) => id !== p.id))} /><span className="min-w-0">{p.nome}</span></label>
        </article>)}
      </div>
      {!connected && <Link to="/conectar-contas" className="mt-4 block text-sm text-primary">Conectar Instagram para colocar na fila, postar ou agendar</Link>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy || !connected || !chosen.length} onClick={() => void submit("fila")}><ListPlus />Colocar na fila</Button>
        <Button variant="outline" disabled={busy || !connected || !chosen.length} onClick={() => void submit("agora")}><Send />Postar agora</Button>
        <Button variant="outline" disabled={busy || !connected || !chosen.length} onClick={() => setScheduling(!scheduling)}><CalendarDays />Agendar</Button>
      </div>
      {scheduling && <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">Data<input className="field" type="date" value={date} disabled={busy} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="grid gap-1 text-sm">Horário local<input className="field" type="time" value={time} disabled={busy} onChange={(e) => setTime(e.target.value)} /></label>
        <Button disabled={busy || !connected || !chosen.length || !date || !time} onClick={() => void submit("agendado")}>Confirmar agendamento</Button>
      </div>}
    </>}
  </section>;
}