import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Plus, ArrowUpRight, Film, Trash2, Check, Send } from "lucide-react";
import { toast } from "sonner";
import { Empty, Modal, PageHeader, seo } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { MediaPlayer, Tabs } from "@/components/v2-ui";
import { uid, useStore, type Product } from "@/lib/store";
import { blankProduct, ETAPA_TONE } from "@/lib/product-fields";
import { ProductEditor, persistProduct, approveProduct, queueProductEdit } from "@/components/product-editor";
import { editingPreviewPaths, productGroup, planAccess, hasEditingError, editingDestination } from "@/lib/logic";
import { PRODUCT_TABS, productInTab, processingProduct, rawDeletionEligible, productDisplayName } from "@/lib/product-workflow";
import { deleteRawVideos } from "@/lib/products.functions";
import { refreshData } from "@/lib/v2-data";
import { EditingErrorCard } from "@/components/editing-errors";
import { RawUploads } from "@/components/raw-uploads";
import { ProductDetails } from "@/components/product-details";
import { downloadVideo } from "@/lib/downloads";
import { WorkerStatus } from "@/components/worker-status";
import { AudioLibrary } from "@/components/audio-library";
import { FinishedVideos } from "@/components/finished-videos";
export const Route = createFileRoute("/_authenticated/produtos/")({
  validateSearch: (search: Record<string, unknown>): { produto?: string; link?: string; tab?: string } => ({
    ...(typeof search["produto"] === "string" ? { produto: search["produto"] } : {}),
    ...(typeof search["link"] === "string" ? { link: search["link"] } : {}),
    ...(typeof search["tab"] === "string" && PRODUCT_TABS.some((tab) => tab === search["tab"]) ? { tab: search["tab"] } : {}),
  }),
  head: () => seo("Edição", "Envie vídeos brutos, escolha estilo e dublagem, aprove prévias e acompanhe suas publicações."),
  component: Products,
});
function Products() {
  const s = useStore(), search = Route.useSearch(), nav = useNavigate();
  const filter = search.tab || "Todos";
  const [novo, setNovo] = useState<Product | null>(() => search.produto ? blankProduct(search.produto, search.link ?? "", s.settings.legendaOpcoes) : null);
  const [busy, setBusy] = useState(false), [selected, setSelected] = useState<string[]>([]), [deleting, setDeleting] = useState<string[]>([]);
  const remove = useServerFn(deleteRawVideos);
  const access = planAccess(s.subscription);
  const errors = s.products.filter((p) => hasEditingError(p, s.jobs));
  const list = s.products.filter((p) => productInTab(p, filter, s.jobs));
  const selecting = ["Brutos", "Edição", "Pendentes"].includes(filter);
  const selectable = list.filter((p) => !processingProduct(p.id, s.jobs) && (filter === "Pendentes" || !!p.rawPath));
  const selectedProducts = selectable.filter((p) => selected.includes(p.id));
  const deleteIds = selectedProducts.filter((p) => rawDeletionEligible(p, s.jobs)).map((p) => p.id);
  const groups = filter === "Todos" ? ["Brutos", "Prévias", "Finalizados"] : [filter];
  function changeTab(tab: string) { setSelected([]); void nav({ to: "/produtos", search: { tab } }); }
  function select(id: string, checked: boolean) { setSelected((ids) => checked ? [...new Set([...ids, id])] : ids.filter((v) => v !== id)); }
  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try { await action(); await refreshData(); setSelected([]); toast.success(message); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível concluir."); }
    finally { setBusy(false); }
  }
  async function create() {
    if (!novo?.nome) return;
    await run(async () => {
      const product = { ...novo, id: uid(), templateId: s.settings.templateId || "classico" };
      await persistProduct(product); setNovo(null);
      await nav({ to: "/produtos/$id", params: { id: product.id } });
    }, "Produto salvo");
  }
  function selectionControl(p: Product) {
    return <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <label className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"><Checkbox aria-label={`Selecionar ${p.nome}`} checked={selected.includes(p.id)} disabled={busy || processingProduct(p.id, s.jobs) || !selectable.some((v) => v.id === p.id)} onCheckedChange={(checked) => select(p.id, checked === true)} />Selecionar</label>
      {filter !== "Pendentes" && p.rawPath && <Button size="icon" variant="ghost" className="size-8 shrink-0 text-destructive" title={processingProduct(p.id, s.jobs) ? "Vídeo em processamento. Aguarde a edição terminar." : "Excluir vídeo bruto"} aria-label={`Excluir ${p.nome}`} disabled={busy || !rawDeletionEligible(p, s.jobs)} onClick={() => setDeleting([p.id])}><Trash2 className="size-3.5" /></Button>}
    </div>;
  }
  return <>
    <PageHeader title="Edição" subtitle="Envie vídeos brutos, escolha a edição, aprove as prévias e acompanhe suas publicações." action={<Button size="sm" onClick={() => setNovo(blankProduct("", "", s.settings.legendaOpcoes))}><Plus />Informação dos produtos</Button>} />
    <div className="mb-4 min-w-0"><Tabs items={PRODUCT_TABS} value={filter} onChange={changeTab} counts={{ Erros: errors.length }} /><span className="text-xs tabular-nums text-muted-foreground">{Number.isFinite(access.limit) ? `${access.used} de ${access.limit} vídeos enviados ${access.periodLabel}` : `Sem limite · ${access.used} vídeos enviados ${access.periodLabel}`}</span></div>
    {filter === "Biblioteca de áudios" ? <AudioLibrary /> : <>
      {!access.canUpload && <div className="mb-4 rounded-lg bg-warning-soft p-4 text-sm">Seu limite de envio foi atingido ou o período de acesso acabou. <Link to="/planos" className="font-semibold text-primary">Conhecer planos</Link></div>}
      {filter === "Brutos" && <RawUploads />}
      {selecting && list.length > 0 && <div className="mb-4 grid min-w-0 gap-2 border-y border-border py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <label className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"><Checkbox checked={selectable.length > 0 && selectedProducts.length === selectable.length} disabled={busy || !selectable.length} onCheckedChange={(checked) => setSelected(checked === true ? selectable.map((p) => p.id) : [])} />Selecionar todos</label>
        <div className="flex min-w-0 flex-wrap gap-2">
          {filter === "Pendentes" && <Button size="sm" disabled={busy || !selectedProducts.length} onClick={() => void run(async () => { for (const p of selectedProducts) await approveProduct(p); }, "Prévias aprovadas")}><Check />Aprovar selecionados ({selectedProducts.length})</Button>}
          {filter === "Edição" && <Button size="sm" disabled={busy || !selectedProducts.length} onClick={() => void run(async () => { for (const p of selectedProducts) await queueProductEdit(p, editingDestination(p.id, s.jobs), s.settings, s.jobs); }, "Edição padrão aplicada")}><Send />Aplicar edição padrão ({selectedProducts.length})</Button>}
          {filter !== "Pendentes" && <Button size="sm" variant="outline" className="text-destructive" disabled={busy || !deleteIds.length} onClick={() => setDeleting(deleteIds)}><Trash2 />Excluir selecionados ({deleteIds.length})</Button>}
        </div>
      </div>}
      {list.length === 0 && <Empty icon="🛍️" title={s.products.length ? "Nada nesta etapa" : "Seu próximo achadinho começa aqui"} text="Envie um vídeo bruto ou cadastre as informações do produto." />}
      {groups.map((group) => <section key={group} className="mb-6 min-w-0">
        {filter === "Todos" && <h2 className="section-title">{group}</h2>}
        {filter === "Edição" ? <div className="grid min-w-0 gap-3">{list.map((p) => <div key={p.id} className="min-w-0 border-b border-border pb-4">
          {selectionControl(p)}
          {processingProduct(p.id, s.jobs) && <p className="mb-2 text-xs text-muted-foreground">Vídeo em processamento. Aguarde a edição terminar.</p>}
          <details className="min-w-0"><summary className="cursor-pointer min-w-0 text-sm font-semibold"><span className="line-clamp-2 break-all" title={p.nome}>{productDisplayName(p.nome)}</span><span className="mt-1 block text-xs font-normal text-muted-foreground">{p.pipeline || p.etapa}</span></summary><div className="mt-4 min-w-0"><ProductEditor key={p.id} product={p} /></div></details>
        </div>)}</div> : <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.filter((p) => filter !== "Todos" || productGroup(p) === group).map((p) => {
            if (filter === "Erros") return <EditingErrorCard key={p.id} product={p} />;
            const [preview, fallback] = filter !== "Brutos" ? editingPreviewPaths(p) : [];
            return <div key={p.id} className="card min-w-0 p-3">
              {selecting && selectionControl(p)}
              {preview ? <><MediaPlayer path={preview} fallbackPath={fallback} portrait ownerOnly />{p.errorMessage && <p role="status" className="mt-2 whitespace-pre-wrap break-words text-xs text-muted-foreground">{p.errorMessage}</p>}</> : p.rawPath ? <MediaPlayer path={p.rawPath} ownerOnly /> : <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-lg bg-secondary text-gold"><Film className="size-8" /><span className="text-xs text-muted-foreground">Sem vídeo enviado</span></div>}
              <div className="min-w-0 px-1 pb-1 pt-3">
                <div className="mb-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><Link to="/produtos/$id" params={{ id: p.id }} title={p.nome} className="min-w-0 line-clamp-2 break-all font-sans text-sm font-semibold">{productDisplayName(p.nome)}</Link><ArrowUpRight className="size-4 shrink-0 text-primary" /></div>
                <p className="mb-2 truncate text-xs text-muted-foreground">Sub ID: {p.subId || "Não definido"}</p>
                <span className={`chip shrink-0 whitespace-nowrap ${ETAPA_TONE[p.etapa] ?? ""}`}>{p.pipeline || p.etapa}</span>
                <WorkerStatus pipeline={p.pipeline} scheduledFor={p.scheduledFor} message={preview ? undefined : p.errorMessage} />
                {filter === "Pendentes" && <Button size="sm" className="mt-3 w-full" disabled={busy} onClick={() => void run(() => approveProduct(p), "Prévia aprovada")}><Check />Aprovar prévia final</Button>}
                {filter === "Aprovados" && p.finalPath && <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => void downloadVideo(p).catch(() => toast.error("Não foi possível baixar o vídeo."))}>Baixar vídeo</Button>}
                {filter === "Postados" && p.reelLink && <Button size="sm" asChild variant="outline" className="mt-3 w-full"><a href={p.reelLink} target="_blank" rel="noreferrer">Ver publicação</a></Button>}
                <Button size="sm" asChild variant="outline" className="mt-3 w-full"><Link to="/produtos/$id" params={{ id: p.id }}>Abrir edição</Link></Button>
              </div>
            </div>;
          })}
        </div>}
      </section>)}
      {filter === "Aprovados" && <FinishedVideos />}
    </>}
    <AlertDialog open={deleting.length > 0} onOpenChange={(open) => { if (!open && !busy) setDeleting([]); }}><AlertDialogContent className="max-w-[calc(100%_-_2rem)] sm:max-w-md"><AlertDialogHeader><AlertDialogTitle>Excluir {deleting.length} vídeo(s)?</AlertDialogTitle><AlertDialogDescription>Isso não pode ser desfeito.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel><Button size="sm" variant="destructive" disabled={busy} onClick={() => void run(async () => { for (let i = 0; i < deleting.length; i += 100) await remove({ data: { ids: deleting.slice(i, i + 100) } }); setDeleting([]); }, "Vídeos excluídos")}><Trash2 />{busy ? "Excluindo…" : "Excluir"}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <Modal title="Informação dos produtos" open={!!novo} onClose={() => setNovo(null)}>{novo && <><ProductDetails product={novo} onChange={setNovo} /><Button size="sm" disabled={busy || !novo.nome} className="mt-4 w-full" onClick={() => void create()}>Salvar e abrir edição</Button></>}</Modal>
  </>;
}
