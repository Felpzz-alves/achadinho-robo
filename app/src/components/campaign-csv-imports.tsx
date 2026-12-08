import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Upload, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { importCampaignCsvFile, removeCampaignCsvFile } from "@/lib/campaigns.functions";
import { fmtDate } from "@/lib/logic";
import { useStore } from "@/lib/store";
import { canImportMultiple } from "@/lib/plans";
import type { Database } from "@/integrations/supabase/types";

const kinds = ["sales", "clicks", "meta"] as const;
type Kind = (typeof kinds)[number];
const labels = { sales: "Shopee · vendas", clicks: "Shopee · cliques", meta: "Meta" };
export function CampaignCsvImports({ files, refresh, onImported }: { files: Database["public"]["Tables"]["csv_imports"]["Row"][]; refresh: () => Promise<unknown>; onImported: () => void }) {
  const multiple = canImportMultiple(useStore().subscription);
  const refs = useRef(new Map<Kind, HTMLInputElement>());
  const working = useRef(false);
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(0), [message, setMessage] = useState("");
  const importFile = useServerFn(importCampaignCsvFile), removeFile = useServerFn(removeCampaignCsvFile);
  async function importFiles(selected: File[], kind: Kind) {
    if (working.current || !selected.length) return;
    if (!multiple && selected.length > 1) { setMessage("Vários arquivos de uma vez a partir do Pro"); return; }
    working.current = true; setBusy(true); setProgress(0); setMessage("");
    let count = 0;
    const errors: string[] = [];
    try {
      const prepared: { nome: string; kind: Kind; text: string }[] = [];
      for (const [index, file] of selected.entries()) {
        try {
          if (file.size > 25 * 1024 * 1024) throw new Error("Cada CSV deve ter até 25 MB.");
          const bytes = await file.arrayBuffer();
          let text: string;
          try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
          catch { text = new TextDecoder("windows-1252").decode(bytes); }
          prepared.push({ nome: file.name, kind, text });
        } catch (e) { errors.push(`${file.name}: ${e instanceof Error ? e.message : "Não foi possível importar."}`); }
        setProgress(Math.round((index + 1) / selected.length * 100));
      }
      if (prepared.length) {
        const result = await importFile({ data: { files: prepared } });
        count += result.count; errors.push(...result.errors);
      }
      if (count) onImported();
      setMessage([`${count} registros importados, sem duplicar.`, ...errors].join("\n"));
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível importar.");
    } finally { working.current = false; setBusy(false); refs.current.forEach((input) => { input.value = ""; }); }
  }
  async function remove(id: string) {
    if (working.current || !window.confirm("Remover este arquivo e os registros que ainda pertencem a ele?")) return;
    working.current = true; setBusy(true);
    try { await removeFile({ data: { id } }); await refresh(); toast.success("Arquivo e seus registros removidos"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível remover."); }
    finally { working.current = false; setBusy(false); }
  }
  return <div className="mb-5 min-w-0">
    <div className="grid gap-3 md:grid-cols-3">{kinds.map((kind) => <div key={kind} className="min-w-0 border-b border-border pb-3" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void importFiles(Array.from(e.dataTransfer.files), kind); }}>
      <Button size="sm" variant="outline" disabled={busy} className="max-w-full" onClick={() => refs.current.get(kind)?.click()}><Upload className="size-3.5 shrink-0" />{kind === "meta" ? "Importar CSV do Meta" : kind === "sales" ? "Importar CSV de vendas" : "Importar CSV de cliques"}</Button>
      <p className="mt-2 text-xs text-muted-foreground">{kind === "meta" ? "Use se não conectar o Meta. Com o CSV, os dados do arquivo têm prioridade sobre a conexão." : "ou arraste os arquivos CSV aqui"}</p>
      <input ref={(element) => { if (element) refs.current.set(kind, element); else refs.current.delete(kind); }} aria-label={`Arquivos CSV ${labels[kind]}`} type="file" accept=".csv,.tsv,text/csv" multiple={multiple} hidden onChange={(e) => void importFiles(Array.from(e.target.files ?? []), kind)} />
    </div>)}</div>
    {!multiple && <p className="mt-2 text-xs text-muted-foreground">Vários arquivos de uma vez a partir do Pro · <Link to="/planos" className="text-primary underline">Ver planos</Link></p>}
    {busy && <div role="status" className="mt-3 text-xs text-primary">Importando… {progress}%<progress value={progress} max={100} className="mt-1 w-full accent-primary" /></div>}
    {message && <p role="status" className="mt-3 whitespace-pre-wrap break-words text-xs">{message}</p>}
    {!!files.length && <div className="mt-4 divide-y divide-border">{[...files].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((file) => <div key={file.id} className="flex min-w-0 items-start gap-3 py-2">
      <div className="min-w-0 flex-1"><p className="line-clamp-2 text-sm font-semibold">{file.nome}</p><p className="mt-1 text-xs tabular-nums text-muted-foreground">{labels[file.tipo as Kind]} · {fmtDate(file.periodo_inicio)}–{fmtDate(file.periodo_fim)} · {file.linhas} linhas · {fmtDate(file.created_at)}</p></div>
      <Button size="sm" variant="ghost" className="h-8 w-8 shrink-0 p-0" title={`Remover ${file.nome}`} aria-label={`Remover ${file.nome}`} disabled={busy} onClick={() => void remove(file.id)}><Trash2 className="size-3.5" /></Button>
    </div>)}</div>}
  </div>;
}