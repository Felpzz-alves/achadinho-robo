import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, LockKeyhole, AudioLines } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { MediaPlayer } from "./v2-ui";
import { useStore } from "@/lib/store";
import { fmtDate, planAccess } from "@/lib/logic";
import { reuseLibraryAudio } from "@/lib/audio-library.functions";
import { signedMedia } from "@/lib/media";
import { refreshData } from "@/lib/v2-data";

export function AudioLibrary({ productId, onUsed }: { productId?: string; onUsed?: (path: string) => void }) {
  const s = useStore();
  const access = planAccess(s.subscription);
  const reuse = useServerFn(reuseLibraryAudio);
  const [generated, setGenerated] = useState(false);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  if (!access.audio) return <div className="flex flex-wrap items-center gap-3 border-y border-border py-4">
    <LockKeyhole className="size-4 shrink-0 text-muted-foreground" /><p className="text-sm text-muted-foreground">Disponível a partir do Pro</p>
    <Button size="sm" variant="outline" asChild><Link to="/planos">Ver planos</Link></Button>
  </div>;
  const audios = s.audioLibrary.filter((a) => a.approved && (!generated || a.category === "ElevenLabs"));
  async function useAudio(audioId: string) {
    const target = productId || chosen[audioId];
    if (!target) return;
    setBusy(audioId);
    try { const result = await reuse({ data: { audioId, productId: target } }); onUsed?.(result.audioPath); await refreshData(); toast.success("Áudio selecionado para o vídeo"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível usar o áudio."); }
    finally { setBusy(""); }
  }
  async function download(audioId: string, path: string, title: string) {
    setBusy(audioId);
    try {
      const response = await fetch(await signedMedia(path));
      if (!response.ok) throw new Error("Não foi possível baixar o áudio.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url; link.download = `${title.replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 80) || "Narracao"}.mp3`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch { toast.error("Não foi possível baixar o áudio."); } finally { setBusy(""); }
  }
  return <section className="min-w-0">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-sans text-base font-semibold">Biblioteca de áudios</h2>
      <Button size="sm" variant={generated ? "default" : "outline"} aria-pressed={generated} onClick={() => setGenerated(!generated)}>Gerados com ElevenLabs</Button>
    </div>
    {!audios.length && <p className="py-4 text-sm text-muted-foreground">Nenhum áudio disponível.</p>}
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{audios.map((a) => <article key={a.id} className="min-w-0 rounded-lg border border-border bg-card p-4">
      <div className="flex items-start gap-2"><AudioLines className="mt-0.5 size-4 shrink-0 text-primary" /><h3 className="min-w-0 flex-1 line-clamp-2 font-sans text-sm font-semibold">{a.title || "Narração"}</h3></div>
      <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{a.texto || ""}</p>
      <p className="my-3 text-xs tabular-nums text-muted-foreground">{a.category} · {fmtDate(a.created_at)}</p>
      <MediaPlayer path={a.audio_path} audio />
      <Button className="mt-3" size="sm" variant="outline" disabled={!!busy} onClick={() => void download(a.id, a.audio_path, a.title)}><Download className="size-3.5" />Baixar</Button>
      <div className="mt-3 grid gap-2">
        {!productId && <select aria-label={`Vídeo para ${a.title}`} className="field !h-8 !min-h-8 !py-0 !text-sm" value={chosen[a.id] || ""} onChange={(e) => setChosen({ ...chosen, [a.id]: e.target.value })}>
          <option value="">Escolha um produto</option>{s.products.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>}
        <Button size="sm" variant="outline" disabled={!!busy || !(productId || chosen[a.id])} onClick={() => void useAudio(a.id)}>{busy === a.id ? "Aguarde…" : "Usar em outro vídeo"}</Button>
      </div>
    </article>)}</div>
  </section>;
}