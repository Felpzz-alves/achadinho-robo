import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { RotateCcw, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { MediaPlayer } from "./v2-ui";
import { useStore, uid, type Product } from "@/lib/store";
import { latestEditingJob, editingErrorMessage, editingRetryJob } from "@/lib/logic";
import { saveRow, tables, refreshData } from "@/lib/v2-data";
import { productDisplayName } from "@/lib/product-workflow";

export function EditingErrorCard({ product }: { product: Product }) {
  const { jobs } = useStore();
  const [busy, setBusy] = useState(false);
  const job = latestEditingJob(product.id, jobs);
  async function retry() {
    if (busy || !product.rawPath || jobs.some((j) => j.product_id === product.id && ["queued", "processing"].includes(j.status))) return;
    setBusy(true);
    try {
      await saveRow("edit_jobs", editingRetryJob(product.id, jobs, uid()));
      const { error } = await tables.from("produtos").update({ pipeline: "Na fila de edição", error_message: "" }).eq("id", product.id);
      if (error) throw new Error("O pedido foi enviado, mas não foi possível atualizar a etapa. Atualize a página.");
      await refreshData();
      toast.success("Vídeo enviado novamente para edição.");
    } catch {
      toast.error("Não foi possível concluir o envio. Atualize a página para conferir a fila antes de tentar novamente.");
      await refreshData();
    } finally { setBusy(false); }
  }
  const pending = jobs.some((j) => j.product_id === product.id && ["queued", "processing"].includes(j.status));
  return <article className="card min-w-0 p-3">
    {product.rawPath ? <MediaPlayer path={product.rawPath} portrait ownerOnly /> : <p className="py-8 text-center text-sm text-muted-foreground">Sem vídeo bruto enviado</p>}
    <h3 title={product.nome} className="mt-4 min-w-0 line-clamp-2 break-all font-sans text-sm font-semibold">{productDisplayName(product.nome)}</h3>
    <p role="alert" className="mt-3 whitespace-pre-wrap break-words text-sm text-destructive">{editingErrorMessage(job?.status === "failed" ? job.error_message || product.errorMessage : product.errorMessage)}</p>
    <div className="mt-4 grid gap-2">
      <Button disabled={busy || pending || !product.rawPath} onClick={() => void retry()}><RotateCcw />{busy ? "Enviando…" : pending ? "Já está na fila" : "Tentar de novo"}</Button>
      <Button asChild variant="outline"><Link to="/produtos/$id" params={{ id: product.id }}><Pencil />Abrir edição</Link></Button>
    </div>
  </article>;
}