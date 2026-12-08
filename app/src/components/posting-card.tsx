import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarIcon, Save, Send, Download, RotateCcw, WandSparkles } from "lucide-react";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Calendar } from "./ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { MediaPlayer } from "./v2-ui";
import { type Product, useStore } from "@/lib/store";
import { postingCaption, postingChoice, editingErrorMessage } from "@/lib/logic";
import { tables, refreshData } from "@/lib/v2-data";
import { generateWriting } from "@/lib/secure.functions";
import { downloadVideo } from "@/lib/downloads";

export function PostingCard({ product, ready = false }: { product: Product; ready?: boolean }) {
  const s = useStore();
  const generated = postingCaption(product, s.settings.legendaTemplate);
  const [caption, setCaption] = useState(product.legenda || generated);
  const previous = useRef(product.legenda || generated);
  useEffect(() => { const next = product.legenda || generated; setCaption((local) => local === previous.current ? next : local); previous.current = next; }, [product.legenda, generated]);
  const [busy, setBusy] = useState(false), [scheduling, setScheduling] = useState(false);
  const [date, setDate] = useState<Date>(), [time, setTime] = useState("12:00");
  const writing = useServerFn(generateWriting);
  const connected = !!s.profile.zernioAccountId;
  async function update(values: object) {
    const { error } = await tables.from("produtos").update(values).eq("id", product.id);
    if (error) throw new Error("Não foi possível salvar sua escolha.");
    await refreshData();
  }
  async function run(action: () => Promise<void>) { if (busy) return; setBusy(true); try { await action(); } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); } }
  async function choose(mode: "agora" | "agendado" | "manual") {
    const choice = postingChoice(mode, connected, date, time);
    await update({ ...choice, legenda: caption, error_message: "" });
    setScheduling(false);
    if (mode === "manual") await downloadVideo(product);
    else toast.success("Escolha salva. Aguardando confirmação do robô.");
  }
  return <article className="card min-w-0">
    <h3 className="mb-3 break-words font-semibold">{product.nome}</h3>
    <div className="mx-auto max-w-64"><MediaPlayer path={product.finalPath} portrait ownerOnly /></div>
    {ready ? <>
      <label className="mt-4 grid gap-2 text-sm">Legenda<textarea className="field min-h-40" value={caption} onChange={(e) => setCaption(e.target.value)} /></label>
      <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => void run(async () => { await update({ legenda: caption }); toast.success("Legenda salva."); })}><Save />Salvar legenda</Button><Button variant="outline" disabled={busy} onClick={() => void run(async () => { const result = await writing({ data: { kind: "caption", productId: product.id } }); setCaption(result.text); await update({ legenda: result.text }); })}><WandSparkles />Gerar legenda com IA</Button></div>
      {!connected && <Link to="/conectar-contas" className="mt-4 block text-sm text-primary">Conectar Instagram para postar ou agendar</Link>}
      <div className="mt-4 flex flex-wrap gap-2"><Button disabled={busy || !connected} onClick={() => void run(() => choose("agora"))}><Send />Postar agora</Button><Button variant="outline" disabled={busy || !connected} onClick={() => setScheduling(!scheduling)}><CalendarIcon />Agendar</Button><Button variant="outline" disabled={busy} onClick={() => void run(() => choose("manual"))}><Download />Vou postar manualmente</Button></div>
      {scheduling && <div className="mt-4 flex flex-wrap items-end gap-3"><Popover><PopoverTrigger asChild><Button variant="outline" disabled={busy}><CalendarIcon />{date ? date.toLocaleDateString("pt-BR") : "Escolher data"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" locale={ptBR} selected={date} onSelect={setDate} className="p-3 pointer-events-auto" /></PopoverContent></Popover><label className="grid gap-1 text-sm">Horário local<input type="time" className="field w-36" value={time} onChange={(e) => setTime(e.target.value)} /></label><Button disabled={busy || !date || !connected} onClick={() => void run(() => choose("agendado"))}>Confirmar agendamento</Button></div>}
      {!!product.modoPostagem && <p className="mt-3 text-sm text-muted-foreground">{product.modoPostagem === "manual" ? "Postagem manual escolhida." : product.modoPostagem === "fila" ? "Na fila · aguardando o robô nos seus horários." : product.modoPostagem === "agora" ? "Postar agora solicitado · aguardando o robô." : `Agendamento solicitado: ${product.postarEm} · aguardando o robô.`}</p>}
    </> : <><p className="mt-4 whitespace-pre-wrap break-words text-sm">{product.legenda}</p>{product.pipeline === "Agendado" && <p className="mt-3 text-sm font-medium">{product.scheduledFor ? new Date(product.scheduledFor).toLocaleString("pt-BR") : "Horário aguardando confirmação"}</p>}{product.reelLink?.startsWith("https://") && <a href={product.reelLink} target="_blank" rel="noreferrer" className="mt-3 block text-sm text-primary">Abrir Reel ↗</a>}</>}
    {product.errorMessage && <div className="mt-4"><p role="alert" className="break-words text-sm text-destructive">{editingErrorMessage(product.errorMessage)}</p><Button variant="outline" className="mt-2" disabled={busy} onClick={() => void run(async () => { await update({ modo_postagem: "", error_message: "" }); toast.success("Erro limpo. Escolha como postar novamente."); })}><RotateCcw />Tentar de novo</Button></div>}
  </article>;
}