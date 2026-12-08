import { useRef, useState } from "react";
import { Upload, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { useStore, uid } from "@/lib/store";
import { planAccess, uploadAllowance, validateMedia, productGroup } from "@/lib/logic";
import { blankProduct } from "@/lib/product-fields";
import { persistProduct } from "./product-editor";
import { uploadMedia } from "@/lib/media";
import { saveRow, refreshData, tables } from "@/lib/v2-data";
import { supabase } from "@/integrations/supabase/client";

export function RawUploads() {
  const sending = useRef(false);
  const s = useStore(), access = planAccess(s.subscription);
  const [busy, setBusy] = useState(false), [items, setItems] = useState<{ name: string; progress: number; state: string }[]>([]);
  const [message, setMessage] = useState("");
  const eligible = s.products.filter((p) => p.rawPath && productGroup(p) === "Brutos" && !s.jobs.some((j) => j.product_id === p.id));
  async function upload(files: File[]) {
    if (sending.current || !files.length) return;
    sending.current = true;
    const allowance = uploadAllowance(files.length, access);
    setMessage(allowance.rejected ? `${allowance.rejected} arquivo(s) bloqueado(s): seu plano permite mais ${allowance.accepted} vídeo(s) ${access.periodLabel}.` : "");
    const accepted = files.slice(0, allowance.accepted);
    setItems(accepted.map((file) => ({ name: file.name, progress: 0, state: "Aguardando" })));
    setBusy(true);
    for (const [index, file] of accepted.entries()) {
      const update = (progress: number, state: string) => setItems((rows) => rows.map((r, i) => i === index ? { ...r, progress, state } : r));
      const product = { ...blankProduct(file.name, "", s.settings.legendaOpcoes), id: uid(), nomeProvisorio: file.name, voiceMode: "elevenlabs", templateId: s.settings.templateId || "classico" };
      let path = "", attached = false;
      try {
        const invalid = validateMedia(file.size, file.name, "video"); if (invalid) throw new Error(invalid);
        await persistProduct(product);
        path = await uploadMedia(file, "video", (percent) => update(percent, "Enviando"));
        await persistProduct({ ...product, rawPath: path, pipeline: "Bruto enviado" });
        attached = true;
        await saveRow("edit_jobs", { product_id: product.id, status: "queued", destination: "post" });
        const { error } = await tables.from("produtos").update({ pipeline: "Na fila de edição" }).eq("id", product.id).eq("pipeline", "Bruto enviado");
        if (error) throw error;
        update(100, "Na fila de edição");
      } catch (e) {
        if (path && !attached) await supabase.storage.from("affiliate-media").remove([path]);
        update(0, e instanceof Error ? e.message : "Falha no envio");
      }
    }
    sending.current = false; setBusy(false); await refreshData();
  }
  async function sendAll() { if (sending.current) return; sending.current = true; setBusy(true); try {
    for (const p of eligible) {
      await saveRow("edit_jobs", { product_id: p.id, status: "queued", destination: "post" });
      const { error } = await tables.from("produtos").update({ pipeline: "Na fila de edição" }).eq("id", p.id).eq("pipeline", p.pipeline ?? "");
      if (error) throw error;
    }
    await refreshData();
    toast.success("Vídeos enviados para edição");
  } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível enviar."); } finally { sending.current = false; setBusy(false); } }
  return <section className="mb-6 border-b border-border pb-6">
    <p className="mb-3 text-sm tabular-nums text-muted-foreground">{Number.isFinite(access.limit) ? `${access.used} de ${access.limit} vídeos ${access.periodLabel}` : `Sem limite · ${access.used} vídeos ${access.periodLabel}`}</p>
    <label className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-secondary p-5" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void upload(Array.from(e.dataTransfer.files)); }}>
      <Upload className="text-primary" /><span className="font-medium">Enviar vídeos brutos</span>
      <input aria-label="Enviar múltiplos vídeos" multiple type="file" accept=".mp4,.mov" disabled={busy || !access.canUpload} className="max-w-full text-xs" onChange={(e) => { void upload(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
    </label>
    {message && <p role="alert" className="mt-3 text-sm text-destructive">{message}</p>}
    {items.map((item, i) => <div key={i} className="mt-3 grid gap-1"><p className="break-words text-sm">{item.name} · {item.state}</p><progress aria-label={`Envio de ${item.name}`} max={100} value={item.progress} className="w-full accent-primary" /><span className="text-xs text-muted-foreground">{item.progress}%</span></div>)}
    <Button className="mt-4" variant="outline" disabled={busy || !eligible.length} onClick={() => void sendAll()}><Send />Enviar todos para edição</Button>
  </section>;
}