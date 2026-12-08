import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Trash2 } from "lucide-react";
import { PageHeader, seo } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { ProductEditor } from "@/components/product-editor";
import { useStore } from "@/lib/store";
import { deleteRawVideos } from "@/lib/products.functions";
import { refreshData } from "@/lib/v2-data";
import { rawDeletionEligible, productDisplayName } from "@/lib/product-workflow";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
export const Route = createFileRoute("/_authenticated/produtos/$id")({
  head: () =>
    seo(
      "Edição do produto",
      "Vídeo bruto, estilo, roteiro, dublagem e aprovação do seu achadinho.",
    ),
  component: Detail,
});
function Detail() {
  const { id } = Route.useParams();
  const s = useStore();
  const nav = useNavigate();
  const remove = useServerFn(deleteRawVideos);
  const [confirmDelete, setConfirmDelete] = useState(false), [busy, setBusy] = useState(false);
  const p = s.products.find((p) => p.id === id);
  if (!p)
    return (
      <div>
        Produto não encontrado.{" "}
        <Link to="/produtos" className="text-primary">
          Voltar aos produtos
        </Link>
      </div>
    );
  return (
    <>
      <Link to="/produtos" className="mb-4 flex items-center gap-1 text-xs text-muted-foreground">
        <ArrowLeft className="size-3" />
        Produtos e edição
      </Link>
      <div title={p.nome} className="min-w-0 [&_h1]:line-clamp-2 [&_h1]:break-all"><PageHeader
        title={productDisplayName(p.nome)}
        subtitle="Envie seu vídeo, escolha o estilo e a voz, e acompanhe a edição até a aprovação."
        action={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Excluir produto"
            title={rawDeletionEligible(p, s.jobs) ? "Excluir vídeo bruto" : "Exclusão disponível apenas para vídeos brutos fora de processamento"}
            disabled={busy || !rawDeletionEligible(p, s.jobs)}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="text-destructive" />
          </Button>
        }
      /></div>
      <AlertDialog open={confirmDelete} onOpenChange={(open) => { if (!busy) setConfirmDelete(open); }}><AlertDialogContent className="max-w-[calc(100%_-_2rem)] sm:max-w-md"><AlertDialogHeader><AlertDialogTitle>Excluir 1 vídeo(s)?</AlertDialogTitle><AlertDialogDescription>Isso não pode ser desfeito.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel><Button size="sm" variant="destructive" disabled={busy} onClick={() => { setBusy(true); void remove({ data: { ids: [p.id] } }).then(async () => { setConfirmDelete(false); await refreshData(); await nav({ to: "/produtos", search: { tab: "Brutos" } }); toast.success("Vídeo excluído"); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Não foi possível excluir.")).finally(() => setBusy(false)); }}> {busy ? "Excluindo…" : "Excluir"}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
      <ProductEditor key={p.id} product={p} />
    </>
  );
}
