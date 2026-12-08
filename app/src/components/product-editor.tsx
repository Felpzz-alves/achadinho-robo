import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Upload, WandSparkles, Send, Check, Save, AudioLines } from "lucide-react";
import { Button } from "./ui/button";
import { MediaPlayer, Waiting, Toggle } from "./v2-ui";
import { ProductDetails } from "./product-details";
import { SubtitlePicker } from "./subtitle-picker";
import { subtitleOptions } from "@/lib/subtitle-options";
import { ShopeePrice } from "./shopee-price";
import { TemplatePicker } from "./template-picker";
import { VoiceRecorder } from "./voice-recorder";
import { DestinationPicker } from "./editing-destination";
import { WorkerStatus } from "./worker-status";
import { AudioLibrary } from "./audio-library";
import { DEFAULT_VOICE_ID } from "@/lib/worker-logic";
import { hasHouseVoice } from "@/lib/plans";
import { useStore, saveSettings, type Product, type Settings } from "@/lib/store";
import { saveRow, refreshData, tables } from "@/lib/v2-data";
import { uploadMedia } from "@/lib/media";
import { planAccess, spNow, editingDestination } from "@/lib/logic";
import type { EditDestination } from "@/lib/v2-types";
import { generateWriting, listUserVoices } from "@/lib/secure.functions";
export async function persistProduct(p: Product) {
  await saveRow(
    "produtos",
    Object.fromEntries(
      Object.entries({ ...p, legendaOpcoes: subtitleOptions(p.legendaOpcoes), voiceId: p.voiceId || DEFAULT_VOICE_ID, ...(p.hashtagsList ? { hashtags: p.hashtagsList.filter(Boolean).join(" "), hashtagsList: p.hashtagsList.filter(Boolean) } : {}) })
        .filter(([k, v]) => v !== undefined && !["zernioPostId", "scheduledFor"].includes(k))
        .map(([k, v]) => [k.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase()), v]),
    ),
  );
}
export async function queueProductEdit(p: Product, destination: EditDestination, settings: Settings, jobs: import("@/lib/v2-types").Job[]) {
  if (!p.rawPath || jobs.some((j) => j.product_id === p.id && j.status === "processing")) throw new Error("Vídeo em processamento ou sem arquivo bruto.");
  const next = { ...p, templateId: p.templateId || settings.templateId || "classico", voiceMode: p.voiceMode || "minha", voiceId: p.voiceId || DEFAULT_VOICE_ID, legendaOpcoes: subtitleOptions(p.legendaOpcoes ?? settings.legendaOpcoes), pipeline: "Na fila de edição" };
  await persistProduct(next);
  if (!jobs.some((j) => j.product_id === p.id && j.status === "queued")) await saveRow("edit_jobs", { product_id: p.id, status: "queued", destination });
  return next;
}
export async function approveProduct(p: Product) {
  const next = { ...p, etapa: "Aprovado" as const, pipeline: "Aprovado", aprovadoEm: spNow().stamp, ordem: Date.now() };
  await persistProduct(next);
  return next;
}
const PIPELINE = [
  "Bruto enviado",
  "Na fila de edição",
  "Em edição",
  "Prévia sem voz",
  "Dublagem",
  "Prévia final",
  "Aprovado",
  "Agendado",
  "Postado",
];
export function ProductEditor({ product }: { product: Product }) {
  const s = useStore();
  const [p, setP] = useState<Product>({ ...product, voiceId: product.voiceId || DEFAULT_VOICE_ID });
  const previous = useRef(product);
  useEffect(() => {
    const before = previous.current;
    setP((local) => {
      const next = { ...local };
      for (const key of ["nome", "categoria", "subcategoria", "hashtags", "hashtagsList", "roteiro"] as const) {
        if (JSON.stringify(local[key]) === JSON.stringify(before[key])) Object.assign(next, { [key]: product[key] });
      }
      return next;
    });
    previous.current = product;
  }, [product]);
  useEffect(() => {
    setP((local) => ({
      ...local,
      pipeline: product.pipeline ?? "",
      previewPath: product.previewPath ?? "",
      finalPath: product.finalPath ?? "",
      errorMessage: product.errorMessage ?? "",
      etapa: product.etapa,
      scheduledFor: product.scheduledFor ?? "",
      zernioPostId: product.zernioPostId ?? "",
    }));
  }, [
    product.pipeline,
    product.previewPath,
    product.finalPath,
    product.errorMessage,
    product.etapa,
    product.scheduledFor,
    product.zernioPostId,
  ]);
  const [busy, setBusy] = useState(false);
  const [destination, setDestination] = useState<EditDestination>(() =>
    editingDestination(product.id, s.jobs),
  );
  const [scripts, setScripts] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [example, setExample] = useState<File | null>(null);
  const access = planAccess(s.subscription);
  const houseVoice = hasHouseVoice(s.subscription);
  const writing = useServerFn(generateWriting);
  const voicesFn = useServerFn(listUserVoices);
  const [voices, setVoices] = useState<{ voice_id: string; name: string }[]>([]);
  const [voiceConnected, setVoiceConnected] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  useEffect(() => {
    if (p.voiceMode !== "elevenlabs") return;
    let cancelled = false;
    setVoiceLoading(true);
    void voicesFn()
      .then((result) => {
        if (!cancelled) {
          setVoices(result.voices);
          setVoiceConnected(result.connected);
          setVoiceError("");
        }
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setVoiceError(
            error instanceof Error ? error.message : "Não foi possível carregar as vozes.",
          );
      })
      .finally(() => {
        if (!cancelled) setVoiceLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [p.voiceMode, voicesFn]);
  async function run(fn: () => Promise<unknown>, msg = "Salvo") {
    setBusy(true);
    try {
      await fn();
      toast.success(msg);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar");
    } finally {
      setBusy(false);
    }
  }
  async function upload(file: File, kind: "video" | "audio") {
    if (kind === "video" && !access.canUpload)
      throw new Error("Limite atingido ou acesso encerrado. Conheça os planos.");
    const path = await uploadMedia(file, kind);
    const next =
      kind === "video"
        ? { ...p, rawPath: path, pipeline: "Bruto enviado", etapa: "Bruto" as const }
        : { ...p, audioPath: path };
    try {
      await persistProduct(next);
      setP(next);
    } catch (e) {
      await import("@/integrations/supabase/client").then(({ supabase }) =>
        supabase.storage.from("affiliate-media").remove([path]),
      );
      throw e;
    }
  }
  const current = p.pipeline || p.etapa;
  return (
    <div className="grid gap-7">
      <section>
        <h2 className="section-title">Seu achadinho</h2>
        <ProductDetails product={p} onChange={setP} save={persistProduct} />
        <Button
          className="mt-4"
          disabled={busy || !p.nome}
          onClick={() => void run(() => persistProduct(p))}
        >
          <Save />
          Salvar produto
        </Button>
      </section>
      <section className="border-t border-border pt-6">
        <h2 className="section-title">Vídeo bruto</h2>
        <DestinationPicker value={destination} onChange={setDestination} disabled={busy} />
        <div className="mb-4 flex flex-wrap gap-2">
          {PIPELINE.map((stage) => (
            <span
              key={stage}
              className={`chip ${current === stage ? "bg-primary text-primary-foreground" : ""}`}
            >
              {stage}
            </span>
          ))}
          {current === "Erro" && <span className="chip bg-danger-soft text-destructive">Erro</span>}
        </div>
        {p.rawPath && <MediaPlayer path={p.rawPath} />}
        <label
          className={`mt-4 flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card p-5 ${busy || !access.canUpload ? "opacity-50" : ""}`}
        >
          <Upload className="text-primary" />
          <span className="text-sm font-medium">{busy ? "Enviando…" : "Enviar vídeo bruto"}</span>
          <span className="text-xs text-muted-foreground">
            MP4 ou MOV · até 500 MB · arquivo privado
          </span>
          <input
            aria-label="Enviar vídeo bruto"
            type="file"
            accept=".mp4,.mov,video/mp4,video/quicktime"
            disabled={busy || !access.canUpload}
            className="max-w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void run(() => upload(file, "video"), "Vídeo enviado");
              e.target.value = "";
            }}
          />
        </label>
        {!access.canUpload && (
          <Button asChild className="mt-3">
            <Link to="/planos">Limite atingido · conhecer planos</Link>
          </Button>
        )}
        <WorkerStatus
          pipeline={p.pipeline}
          scheduledFor={p.scheduledFor}
          message={p.errorMessage}
        />
      </section>
      <section className="border-t border-border pt-6">
        <h2 className="section-title">Redline · gancho na tela</h2>
        <label className="mb-4 grid gap-2 text-sm">Texto do gancho<input aria-label="Texto do gancho" className="field" value={p.hookText ?? ""} maxLength={60} onChange={(e) => setP({ ...p, hookText: e.target.value })} /></label>
        <Toggle label="Legenda no vídeo" checked={p.legendaVideo ?? false} onChange={(legendaVideo) => setP({ ...p, legendaVideo })} />
        {p.legendaVideo && <SubtitlePicker value={p.legendaOpcoes} hook={p.hookText ?? ""} disabled={busy} onChange={(legendaOpcoes) => setP({ ...p, legendaOpcoes })} />}
        <div className="mb-4">
          <p className="text-sm font-medium">Padrão Achadinho</p>
          <p className="mt-1 text-xs text-muted-foreground">
            9:16 · gancho no topo · marca d’água com seu @ · narração animada · legendas
          </p>
        </div>
        <TemplatePicker
          value={p.templateId || s.settings.templateId || "classico"}
          handle={s.profile.loja}
          onChange={(templateId) => setP({ ...p, templateId })}
        />
        {s.customTemplates
          .filter((t) => t.user_id === s.subscription?.user_id)
          .map((t) => (
            <Button
              key={t.id}
              variant={p.templateId === t.id ? "default" : "outline"}
              className="mt-3"
              onClick={() => setP({ ...p, templateId: t.id })}
            >
              {t.name}
            </Button>
          ))}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => void run(() => persistProduct(p))}>
            Salvar estilo
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              saveSettings({ ...s.settings, templateId: p.templateId || "classico" });
              toast.success("Padrão definido para novos produtos");
            }}
          >
            Definir como meu padrão
          </Button>
        </div>
        <details className="mt-5 border-t border-border pt-4">
          <summary className="cursor-pointer text-sm font-semibold">Quero outro padrão</summary>
          <div className="mt-4 grid gap-3">
            <label className="grid gap-2 text-sm">
              Descreva o estilo que você quer
              <textarea
                className="field min-h-24"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm">
              Vídeo de exemplo
              <input
                type="file"
                accept=".mp4,.mov"
                className="field"
                onChange={(e) => setExample(e.target.files?.[0] ?? null)}
              />
            </label>
            <Button
              disabled={busy || !description || !example}
              onClick={() =>
                void run(async () => {
                  if (!example) return;
                  const path = await uploadMedia(example, "video");
                  const request = {
                    user_id: s.subscription?.user_id,
                    product_id: p.id,
                    description,
                    example_path: path,
                    status: "Em avaliação",
                  };
                  const id = crypto.randomUUID();
                  await saveRow("style_requests", { ...request, id });
                  let analysis = "";
                  try {
                    analysis = (await writing({ data: { kind: "style", description } })).text;
                  } catch (e) {
                    toast.error(
                      e instanceof Error
                        ? e.message
                        : "Análise com IA indisponível. O pedido foi salvo.",
                    );
                  }
                  if (analysis) {
                    const { data: user } = await import("@/integrations/supabase/client").then(
                      ({ supabase }) => supabase.auth.getUser(),
                    );
                    if (user.user) {
                      const { saveStyleAnalysis } = await import("@/lib/style.functions");
                      await saveStyleAnalysis({ data: { id, analysis } });
                    }
                  }
                  setDescription("");
                  setExample(null);
                }, "Pedido enviado para avaliação")
              }
            >
              Enviar pedido de estilo
            </Button>
            {s.styleRequests
              .filter((r) => r.product_id === p.id)
              .map((r) => (
                <div key={r.id} className="rounded-lg bg-secondary p-4">
                  <span className="chip">{r.status}</span>
                  <p className="mt-2 whitespace-pre-wrap text-sm">
                    {r.analysis || "Pedido salvo. A análise escrita está pendente."}
                  </p>
                </div>
              ))}
          </div>
        </details>
      </section>
      <ShopeePrice product={p} onChange={setP} save={persistProduct} />
      <section className="border-t border-border pt-6">
        <h2 className="section-title">Roteiro da narração</h2>
        <textarea
          aria-label="Roteiro da narração"
          className="field min-h-32"
          value={p.roteiro}
          onChange={(e) => setP({ ...p, roteiro: e.target.value })}
        />
        <div className="mt-3 flex gap-3">
          <Button
            disabled={busy || !access.audio}
            title={access.audio ? "Gerar três variações" : "Disponível nos planos Pro, Max e Studio"}
            onClick={() =>
              void run(async () => {
                await persistProduct(p);
                const result = await writing({ data: { kind: "script", productId: p.id } });
                setScripts(result.text.split(/\n\s*---\s*\n/));
              }, "Roteiros gerados")
            }
          >
            <WandSparkles />
            Gerar com IA
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void run(() => persistProduct(p))}
          >
            Salvar roteiro
          </Button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {scripts.map((text, i) => (
            <div className="card" key={i}>
              <p className="whitespace-pre-wrap text-xs">{text}</p>
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => {
                  setP({ ...p, roteiro: text });
                  void run(() => persistProduct({ ...p, roteiro: text }));
                }}
              >
                Usar esta variação
              </Button>
            </div>
          ))}
        </div>
      </section>
      <section className="border-t border-border pt-6">
        <h2 className="section-title">Dublagem</h2>
        <div className="mb-4 grid gap-2 sm:grid-cols-3">
          {[
            ["minha", "Minha voz"],
            ["elevenlabs", "Gerar narração"],
            ["biblioteca", "Biblioteca de áudios"],
          ].map(([value, label]) => (
            <Button
              key={value}
              variant={(p.voiceMode || "minha") === value ? "default" : "outline"}
              onClick={() => setP({ ...p, voiceMode: value ?? "minha" })}
            >
              {label}
            </Button>
          ))}
        </div>
        {(p.voiceMode || "minha") === "minha" && (
          <div className="grid gap-3">
            <VoiceRecorder
              disabled={busy}
              previewPath={p.previewPath || p.finalPath}
              narration={p.roteiro}
              onRecorded={(file) => void run(() => upload(file, "audio"), "Voz enviada")}
            />
            <label className="text-sm">
              Ou envie um áudio
              <input
                aria-label="Enviar áudio"
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,.webm"
                className="field mt-2"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void run(() => upload(file, "audio"), "Áudio enviado");
                }}
              />
            </label>
            {p.audioPath && <MediaPlayer path={p.audioPath} audio />}
          </div>
        )}
        {p.voiceMode === "elevenlabs" && (
          <div className="grid gap-3">
            <label className="grid gap-2 text-sm">
              Voz ElevenLabs
              <select
                className="field"
                disabled={busy || voiceLoading || !voiceConnected}
                value={p.voiceId || DEFAULT_VOICE_ID}
                onChange={(e) => {
                  const next = { ...p, voiceId: e.target.value };
                  setP(next);
                  void run(() => persistProduct(next));
                }}
              >
                <option value={DEFAULT_VOICE_ID}>Ana Alice - Friendly and Clear</option>
                {p.voiceId &&
                  p.voiceId !== DEFAULT_VOICE_ID &&
                  !voices.some((v) => v.voice_id === p.voiceId) && (
                    <option value={p.voiceId}>Voz selecionada</option>
                  )}
                {voices
                  .filter((v) => v.voice_id !== DEFAULT_VOICE_ID)
                  .map((voice) => (
                    <option key={voice.voice_id} value={voice.voice_id}>
                      {voice.name}
                    </option>
                  ))}
              </select>
            </label>
            {voiceLoading && <p className="text-xs text-muted-foreground">Carregando vozes…</p>}
            {voiceError && (
              <p role="alert" className="text-sm text-destructive">
                {voiceError}
              </p>
            )}
            {!houseVoice && !voiceConnected && !voiceLoading && !voiceError && (
              <p role="alert" className="text-xs text-warning">
                Conecte sua conta ElevenLabs em <Link to="/conectar-contas" className="text-primary underline">Conectar contas</Link> para narrar.
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {houseVoice ? "A voz profissional é criada pelo robô quando você envia para edição." : "A voz é criada pelo robô quando você envia para edição, usando os créditos da sua conta ElevenLabs."}
            </p>
          </div>
        )}
        {p.voiceMode === "biblioteca" && <AudioLibrary productId={p.id} onUsed={(audioPath) => setP((local) => ({ ...local, audioPath, voiceMode: "biblioteca" }))} />}
      </section>
      <section className="border-t border-border pt-6">
        <h2 className="section-title">Prévias e aprovação</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Prévia sem voz</p>
            {p.previewPath ? (
              <MediaPlayer path={p.previewPath} />
            ) : (
              <Waiting title="Aguardando edição" />
            )}
          </div>
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Prévia final</p>
            {p.finalPath ? (
              <MediaPlayer path={p.finalPath} />
            ) : (
              <Waiting title="Aguardando prévia final" />
            )}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            disabled={
              busy ||
              !p.rawPath ||
              s.jobs.some(
                (j) => j.product_id === p.id && ["queued", "processing"].includes(j.status),
              )
            }
            onClick={() =>
              void run(async () => {
                const next = await queueProductEdit(p, destination, s.settings, s.jobs);
                setP(next);
              }, "Na fila de edição")
            }
          >
            <Send />
            Enviar para edição
          </Button>
          <Button
            variant="outline"
            disabled={busy || (!p.finalPath && p.etapa !== "Editado") || p.etapa === "Aprovado"}
            onClick={() =>
              void run(async () => {
                const next = await approveProduct(p);
                setP(next);
              }, "Vídeo aprovado")
            }
          >
            <Check />
            Aprovar prévia final
          </Button>
        </div>
      </section>
    </div>
  );
}
