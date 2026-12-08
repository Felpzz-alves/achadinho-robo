import { useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, Plus, Trash2, Pencil } from "lucide-react";
import { Button } from "./ui/button";
import { Tabs, MediaPlayer } from "./v2-ui";
import { CsvImporter, FormFields, Modal, type FieldDef } from "./kit";
import { useStore, uid } from "@/lib/store";
import { saveRow, deleteRow, tables, refreshData } from "@/lib/v2-data";
import { uploadMedia } from "@/lib/media";
import { parseNum } from "@/lib/logic";
import { PLAN_CATALOG } from "@/lib/plans";
const COMMON: FieldDef[] = [
  { key: "produto", label: "Produto" },
  { key: "anunciante", label: "Anunciante" },
  { key: "dias", label: "Dias no ar", type: "number" },
  { key: "gancho", label: "Gancho" },
  { key: "formato", label: "Formato" },
  { key: "library_link", label: "Link da biblioteca", type: "url" },
  { key: "shopee_link", label: "Link Shopee", type: "url" },
];
const RANK: FieldDef[] = [
  { key: "produto", label: "Produto" },
  { key: "shopee_link", label: "Link Shopee", type: "url" },
  { key: "vendidos", label: "Vendidos", type: "number" },
  { key: "estoque", label: "Estoque", type: "number" },
  { key: "nota", label: "Nota", type: "number" },
  { key: "preco", label: "Preço", type: "number" },
  { key: "comissao_percent", label: "Comissão %", type: "number" },
  { key: "dias", label: "Dias de anúncio", type: "number" },
  { key: "score", label: "Score", type: "number" },
  { key: "week_label", label: "Semana" },
];
export function AdminArea() {
  const s = useStore();
  const [tab, setTab] = useState("Ranking");
  const [edit, setEdit] = useState<Record<string, unknown> | null>(null);
  const [demo, setDemo] = useState(String(s.appSettings["demo_video_url"] ?? ""));
  const [prices, setPrices] = useState({
    Básico: Number(s.appSettings["price_Básico"] ?? PLAN_CATALOG[0].price),
    Pro: Number(s.appSettings["price_Pro"] ?? PLAN_CATALOG[1].price),
    Max: Number(s.appSettings["price_Max"] ?? PLAN_CATALOG[2].price),
    Studio: PLAN_CATALOG[3].price,
  });
  const [busy, setBusy] = useState(false);
  if (!s.admin) return null;
  const table =
    tab === "Ranking"
      ? "weekly_ranking"
      : tab === "Vídeos em alta"
        ? "trending_videos"
        : "running_ads";
  const fields = tab === "Ranking" ? RANK : COMMON;
  const rows = tab === "Ranking" ? s.ranking : tab === "Vídeos em alta" ? s.trending : s.running;
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      toast.success("Alterações salvas");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setBusy(false);
    }
  }
  const blank = () => Object.fromEntries(fields.map((f) => [f.key, f.type === "number" ? 0 : ""]));
  return (
    <section className="mt-10 border-t border-border pt-7">
      <h2 className="mb-2 flex items-center gap-2 text-xl font-semibold">
        <ShieldCheck className="size-5 text-gold" />
        Administração
      </h2>
      <p className="mb-5 text-sm text-muted-foreground">
        Publique as seleções da equipe, ajuste os planos e avalie pedidos de estilo.
      </p>
      <Tabs
        items={[
          "Ranking",
          "Vídeos em alta",
          "Campanhas rodando",
          "Áudios",
          "Estilos",
          "App e preços",
        ]}
        value={tab}
        onChange={setTab}
      />
      {["Ranking", "Vídeos em alta", "Campanhas rodando"].includes(tab) && (
        <>
          <div className="mb-4 flex justify-end">
            <Button onClick={() => setEdit(blank())}>
              <Plus />
              Adicionar
            </Button>
          </div>
          <div className="grid gap-2">
            {rows.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between border-b border-border py-3"
              >
                <span className="text-sm">{r.produto}</span>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Editar"
                    onClick={() => setEdit({ ...r })}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Excluir"
                    onClick={() =>
                      confirm("Excluir este item?") && void run(() => deleteRow(table, r.id))
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <details className="mt-5">
            <summary className="cursor-pointer text-sm font-medium">Importar CSV</summary>
            <div className="mt-3">
              <CsvImporter
                buttonLabel="Publicar linhas do CSV"
                targets={fields.map((f) => ({
                  key: f.key,
                  label: f.label,
                  patterns: [new RegExp(f.key, "i"), new RegExp(f.label, "i")],
                  required: f.key === "produto",
                }))}
                onImport={(rs) =>
                  void run(async () => {
                    for (const row of rs) {
                      const values = Object.fromEntries(
                        fields.map((f) => [
                          f.key,
                          f.type === "number" ? parseNum(row[f.key]) : (row[f.key] ?? ""),
                        ]),
                      );
                      await saveRow(table, {
                        ...values,
                        id: uid(),
                        updated_at: new Date().toISOString(),
                      });
                    }
                  })
                }
              />
            </div>
          </details>
          <Modal open={!!edit} onClose={() => setEdit(null)} title="Editar seleção">
            {edit && (
              <>
                <FormFields fields={fields} value={edit} onChange={setEdit} />
                <Button
                  className="mt-4 w-full"
                  disabled={busy || !edit["produto"]}
                  onClick={() =>
                    void run(async () => {
                      await saveRow(table, {
                        ...edit,
                        id: edit["id"] ?? uid(),
                        updated_at: new Date().toISOString(),
                      });
                      setEdit(null);
                    })
                  }
                >
                  Salvar
                </Button>
              </>
            )}
          </Modal>
        </>
      )}
      {tab === "App e preços" && (
        <div className="grid gap-4">
          <label className="grid gap-2 text-sm">
            URL do vídeo de demonstração
            <input
              type="url"
              className="field"
              value={demo}
              onChange={(e) => setDemo(e.target.value)}
            />
          </label>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {Object.entries(prices).map(([name, price]) => (
              <label key={name} className="grid gap-2 text-sm">
                Preço {name} (R$/mês)
                <input
                  type="number"
                  min="0"
                  className="field"
                  value={price}
                  onChange={(e) => setPrices({ ...prices, [name]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
          <Button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (demo && !/^https:\/\//.test(demo)) throw new Error("Use uma URL https válida.");
                await saveRow("app_settings", {
                  key: "demo_video_url",
                  value: demo,
                  updated_at: new Date().toISOString(),
                });
                for (const [name, price] of Object.entries(prices))
                  await saveRow("app_settings", {
                    key: "price_" + name,
                    value: price,
                    updated_at: new Date().toISOString(),
                  });
              })
            }
          >
            Salvar app e preços
          </Button>
        </div>
      )}
      {tab === "Estilos" && (
        <div className="grid gap-5">
          {s.styleRequests.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum pedido de estilo.</p>
          )}
          {s.styleRequests.map((r) => (
            <div key={r.id} className="card">
              <span className="chip">{r.status}</span>
              <p className="my-3 text-sm">{r.description}</p>
              <MediaPlayer path={r.example_path} />
              <p className="my-3 whitespace-pre-wrap text-sm text-muted-foreground">
                {r.analysis || "Análise escrita pendente."}
              </p>
              <Button
                disabled={busy || r.status === "Aprovado"}
                onClick={() =>
                  void run(async () => {
                    const name = prompt("Nome do novo padrão:");
                    if (!name) return;
                    const specification = prompt(
                      "Especificação do estilo:",
                      r.analysis || r.description,
                    );
                    if (!specification) return;
                    await saveRow("custom_templates", {
                      id: uid(),
                      user_id: r.user_id,
                      name,
                      specification,
                    });
                    await saveRow("style_requests", { ...r, status: "Aprovado" });
                  })
                }
              >
                Aprovar e criar padrão
              </Button>
            </div>
          ))}
        </div>
      )}
      {tab === "Áudios" && (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">
            Somente áudios de pessoas com consentimento ativo podem ser publicados.
          </p>
          {s.audioLibrary.map((a) => (
            <div key={a.id} className="card">
              <h3>{a.title}</h3>
              <MediaPlayer path={a.audio_path} audio />
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => void run(() => deleteRow("audio_library", a.id))}
              >
                Remover
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            onClick={() =>
              setEdit({ title: "", category: "", duration: 0, user_id: "", audio_path: "" })
            }
          >
            <Plus />
            Adicionar áudio aprovado
          </Button>
          <Modal title="Adicionar áudio" open={!!edit} onClose={() => setEdit(null)}>
            {edit && (
              <div className="grid gap-3">
                <FormFields
                  value={edit}
                  onChange={setEdit}
                  fields={[
                    { key: "title", label: "Título" },
                    { key: "category", label: "Categoria" },
                    { key: "duration", label: "Duração (segundos)", type: "number" },
                    { key: "user_id", label: "ID da pessoa que autorizou o uso" },
                    { key: "audio_path", label: "Caminho do áudio na área privada" },
                  ]}
                />
                <p className="text-xs text-muted-foreground">
                  Informe o caminho de um áudio pertencente à pessoa acima. O consentimento é
                  conferido ao salvar.
                </p>
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await saveRow("audio_library", { ...edit, id: uid(), approved: true });
                      setEdit(null);
                    })
                  }
                >
                  Publicar áudio
                </Button>
              </div>
            )}
          </Modal>
        </div>
      )}
    </section>
  );
}
