import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Instagram,
  Megaphone,
  ChartNoAxesCombined,
  AudioLines,
  ShoppingBag,
  CheckCircle2,
  Circle,
  LockKeyhole,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader, seo } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { credentialStatus, saveCredential, deleteCredential } from "@/lib/secure.functions";
import { useStore } from "@/lib/store";
import { hasHouseVoice } from "@/lib/plans";
import { connectInstagram, instagramStatus, disconnectInstagram } from "@/lib/zernio.functions";
import { refreshData } from "@/lib/v2-data";
import { MetaAdsConnection } from "@/components/meta-ads-connection";
import { ShopeeConnection } from "@/components/shopee-connection";
export const Route = createFileRoute("/_authenticated/conectar-contas")({
  head: () =>
    seo("Conectar contas", "Prepare Instagram, Meta Ads, Google Ads e ElevenLabs; importe os relatórios CSV da Shopee em Campanhas."),
  component: Connections,
});
function Connections() {
  const { user } = Route.useRouteContext();
  const s = useStore();
  const houseVoice = hasHouseVoice(s.subscription);
  const [key, setKey] = useState("");
  const [connection, setConnection] = useState({ connected: false, lastFour: "" });
  const [busy, setBusy] = useState(false);
  const [instagram, setInstagram] = useState({
    connected: false,
    username: "",
    accounts: [] as { id: string; username: string }[],
  });
  const [instagramBusy, setInstagramBusy] = useState(false);
  const [instagramError, setInstagramError] = useState("");
  const startInstagram = useServerFn(connectInstagram);
  const syncInstagram = useServerFn(instagramStatus);
  const removeInstagram = useServerFn(disconnectInstagram);
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const accountId =
      params.get("connected") === "instagram" ? (params.get("accountId") ?? "") : "";
    setInstagramBusy(true);
    void syncInstagram({ data: { accountId } })
      .then(async (result) => {
        if (cancelled) return;
        setInstagram(result);
        await refreshData();
        // Callback query values never establish ownership; the server verifies profile membership.
        if (accountId) window.history.replaceState({}, "", window.location.pathname);
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setInstagramError(
            e instanceof Error ? e.message : "Não foi possível consultar Instagram.",
          );
      })
      .finally(() => {
        if (!cancelled) setInstagramBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [syncInstagram]);
  async function instagramAction(disconnect = false) {
    setInstagramBusy(true);
    setInstagramError("");
    try {
      if (disconnect) {
        await removeInstagram();
        setInstagram({ connected: false, username: "", accounts: [] });
        await refreshData();
      } else {
        const result = await startInstagram();
        window.location.assign(result.authUrl);
      }
    } catch (e) {
      setInstagramError(e instanceof Error ? e.message : "Não foi possível conectar Instagram.");
    } finally {
      setInstagramBusy(false);
    }
  }
  const status = useServerFn(credentialStatus),
    save = useServerFn(saveCredential),
    del = useServerFn(deleteCredential);
  useEffect(() => {
    void status()
      .then(setConnection)
      .catch(() => toast.error("Não foi possível consultar a conexão ElevenLabs."));
  }, [status]);
  async function run(disconnect = false) {
    setBusy(true);
    try {
      setConnection(disconnect ? await del() : await save({ data: { key } }));
      setKey("");
      toast.success(disconnect ? "Chave removida" : "Chave guardada com segurança");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader
        title="Conectar contas"
        subtitle="Prepare suas contas e links para reunir vídeos, anúncios e resultados em um só lugar."
      />
      <section className="mb-7 border-b border-border pb-6">
        <h2 className="mb-4 text-lg font-semibold">Sua central está tomando forma</h2>
        <div className="flex flex-wrap gap-3">
          {[
            ["Instagram", instagram.connected],
            ["Meta Ads", !!s.profile.metaAdAccountId],
            ["Google Ads", false],
            ["ElevenLabs", houseVoice || connection.connected],
          ].map(([name, done]) => (
            <span
              key={String(name)}
              className={`flex items-center gap-2 text-xs ${done ? "text-success" : "text-muted-foreground"}`}
            >
              {done ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
              {name}
            </span>
          ))}
        </div>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <div className="flex items-center gap-3">
            <Instagram className="text-primary" />
            <h2 className="text-lg font-semibold">Instagram</h2>
          </div>
          <span
            className={`chip mt-4 ${instagram.connected ? "bg-success-soft text-success" : ""}`}
          >
            {instagram.connected
              ? `Instagram conectado: @${instagram.username.replace(/^@/, "")}`
              : "Aguardando conexão"}
          </span>
          <p className="my-4 text-sm text-muted-foreground">
            Conecte sua conta profissional pelo Zernio para o robô publicar seus vídeos aprovados.
          </p>
          <Button
            disabled={instagramBusy}
            variant={instagram.connected ? "outline" : "default"}
            onClick={() => void instagramAction(instagram.connected)}
          >
            {instagramBusy
              ? "Aguarde…"
              : instagram.connected
                ? "Desconectar Instagram"
                : "Conectar Instagram"}
          </Button>
          {!instagram.connected && instagram.accounts.length > 0 && (
            <label className="mt-4 grid gap-2 text-sm">
              Instagram da sua central
              <select
                className="field"
                value=""
                disabled={instagramBusy}
                onChange={(e) => {
                  const accountId = e.target.value;
                  if (!accountId) return;
                  setInstagramBusy(true);
                  void syncInstagram({ data: { accountId } })
                    .then(async (result) => {
                      setInstagram(result);
                      await refreshData();
                    })
                    .catch((e: unknown) =>
                      setInstagramError(
                        e instanceof Error ? e.message : "Não foi possível selecionar a conta.",
                      ),
                    )
                    .finally(() => setInstagramBusy(false));
                }}
              >
                <option value="">Escolha a conta conectada</option>
                {instagram.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    @{a.username}
                  </option>
                ))}
              </select>
            </label>
          )}
          {instagramError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {instagramError}
            </p>
          )}
          {instagram.connected && (
            <p className="mt-3 text-xs text-muted-foreground">
              Desconectar remove o vínculo desta central; autorizações no Zernio permanecem.
            </p>
          )}
        </section>
        <MetaAdsConnection />
        {[
          {
            name: "Google Ads",
            icon: ChartNoAxesCombined,
            detail: "Campanhas, investimento e resultados dos seus anúncios.",
          },
        ].map((c) => (
          <section className="card" key={c.name}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-lg bg-secondary text-primary">
                <c.icon />
              </span>
              <h2 className="text-lg font-semibold">{c.name}</h2>
            </div>
            <span className="chip mt-4">Aguardando liberação</span>
            <p className="my-4 text-sm text-muted-foreground">{c.detail}</p>
            <Button disabled>Conectar</Button>
            <span className="ml-3 text-xs text-muted-foreground">Disponível em breve</span>
          </section>
        ))}
        <section className="card">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-lg bg-secondary text-primary">
              <AudioLines />
            </span>
            <h2 className="text-lg font-semibold">ElevenLabs</h2>
          </div>
          {houseVoice ? (
            <span className="mt-4 inline-flex max-w-full shrink-0 whitespace-nowrap rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">Voz profissional incluída no seu plano</span>
          ) : <>
          <span
            className={`chip mt-4 ${connection.connected ? "bg-success-soft text-success" : ""}`}
          >
            {connection.connected ? "Chave salva" : "Aguardando conexão"}
          </span>
          <p className="my-4 text-sm text-muted-foreground">
            Seu plano usa a sua conta ElevenLabs para a narração.
          </p>
          <label className="grid gap-2 text-sm">
            Sua API key
            <input
              type="password"
              autoComplete="off"
              className="field"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Cole sua chave ElevenLabs"
            />
          </label>
          <div className="mt-3 flex gap-2">
            <Button disabled={busy || key.length < 8} onClick={() => void run()}>
              Salvar chave
            </Button>
            {connection.connected && (
              <Button variant="outline" disabled={busy} onClick={() => void run(true)}>
                Desconectar
              </Button>
            )}
          </div>
          <p className="mt-3 flex items-center gap-1 text-[11px] text-muted-foreground">
            <LockKeyhole className="size-3" />
            Criptografada e guardada somente no servidor.
          </p>
          </>}
        </section>
        <ShopeeConnection userId={user.id} />
      </div>
      <div className="mt-6 text-xs text-muted-foreground">
        Importe o relatório CSV da Shopee em <Link to="/campanhas" className="text-primary underline">Campanhas</Link>.
      </div>
    </>
  );
}
