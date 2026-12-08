import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { finishedVideos } from "@/lib/logic";
import { downloadVideo, prepareVideoZip, deliverZip } from "@/lib/downloads";
import { MediaPlayer } from "./v2-ui";
import { Button } from "./ui/button";
import { productDisplayName } from "@/lib/product-workflow";

export function FinishedVideos() {
  const s = useStore();
  const videos = finishedVideos(s.products).filter((p) => (p.etapa === "Aprovado" || p.pipeline === "Aprovado") && p.pipeline !== "Postado");
  const [selected, setSelected] = useState<string[]>([]);
  const [captions, setCaptions] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [archive, setArchive] = useState<Blob | null>(null);
  async function prepare(all: boolean) {
    setBusy(true);
    setArchive(null);
    setProgress(0);
    try {
      setArchive(
        await prepareVideoZip(
          videos.filter((p) => all || selected.includes(p.id)),
          captions,
          setProgress,
        ),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível preparar o ZIP.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mt-8 border-t border-border pt-6">
      <h2 className="section-title">Meus vídeos prontos</h2>
      {videos.length === 0 ? (
        <div className="py-6 text-sm text-muted-foreground">
          Seus vídeos finalizados aparecerão aqui para baixar, junto com as legendas, quando o robô
          concluir a edição.
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={captions}
                disabled={busy}
                onChange={(e) => {
                  setCaptions(e.target.checked);
                  setArchive(null);
                }}
              />
              Incluir legendas .txt no ZIP
            </label>
            <Button
              variant="outline"
              disabled={busy || !videos.some((p) => selected.includes(p.id))}
              onClick={() => void prepare(false)}
            >
              <Download />
              Baixar selecionados
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => void prepare(true)}>
              <Download />
              Baixar todos
            </Button>
          </div>
          {busy && (
            <div className="mb-4 grid gap-2" role="status">
              <span className="text-sm">Preparando ZIP · {Math.round(progress)}%</span>
              <progress
                aria-label="Progresso do ZIP"
                className="w-full accent-primary"
                max={100}
                value={progress}
              />
            </div>
          )}
          {archive && (
            <div className="mb-4">
              <Button
                onClick={() =>
                  void deliverZip(archive).catch(() =>
                    toast.error("Não foi possível baixar o ZIP."),
                  )
                }
              >
                <Download />
                Baixar ZIP pronto
              </Button>
              <span className="ml-3 text-xs text-muted-foreground">
                {(archive.size / 1024 / 1024).toFixed(1)} MB
              </span>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((p) => (
              <div className="card min-w-0" key={p.id}>
                <MediaPlayer path={p.finalPath} />
                <label className="my-3 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-sm font-semibold">
                  <input
                    aria-label={`Selecionar ${p.nome}`}
                    type="checkbox"
                    checked={selected.includes(p.id)}
                    disabled={busy}
                    onChange={(e) => {
                      setSelected(
                        e.target.checked
                          ? [...selected, p.id]
                          : selected.filter((id) => id !== p.id),
                      );
                      setArchive(null);
                    }}
                  />
                  <span title={p.nome} className="min-w-0 line-clamp-2 break-all">{productDisplayName(p.nome)}</span>
                </label>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void downloadVideo(p).catch((e: unknown) =>
                      toast.error(e instanceof Error ? e.message : "Falha no download."),
                    )
                  }
                >
                  <Download />
                  Baixar
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
