import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Megaphone } from "lucide-react";
import { Button } from "./ui/button";
import { connectMetaAds, metaAdsAccounts } from "@/lib/campaigns.functions";
import { refreshData } from "@/lib/v2-data";
import { useStore } from "@/lib/store";
export function MetaAdsConnection() {
  const s = useStore();
  const connect = useServerFn(connectMetaAds),
    list = useServerFn(metaAdsAccounts);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [result, setResult] = useState({
    accounts: [] as { id: string; name: string }[],
    connections: [] as { id: string; name: string }[],
    accountId: "",
    selected: "",
  });
  const [choosing, setChoosing] = useState(false);
  async function sync(accountId = "", adAccountId = "") {
    setBusy(true);
    setError("");
    try {
      const r = await list({ data: { accountId, adAccountId } });
      setResult(r);
      if (adAccountId) {
        setChoosing(false);
        await refreshData();
        window.history.replaceState({}, "", window.location.pathname);
      } else if (r.accounts.length && !r.selected) setChoosing(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível consultar Meta Ads.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const isAds = ["facebook", "facebook_ads", "meta", "metaads", "facebook-ads"].includes(
      p.get("connected") ?? "",
    );
    void sync(isAds ? (p.get("accountId") ?? "") : "");
  }, []);
  const connected = !!s.profile.metaAdAccountId || !!result.selected;
  return (
    <section className="card">
      <div className="flex items-center gap-3">
        <Megaphone className="text-primary" />
        <h2 className="text-lg font-semibold">Meta Ads (anúncios)</h2>
      </div>
      <span className={`chip mt-4 ${connected ? "bg-success-soft text-success" : ""}`}>
        {connected
          ? `Conta conectada: ${s.profile.metaAdAccountId || result.selected}`
          : "Aguardando conexão"}
      </span>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              const r = await connect();
              window.location.assign(r.authUrl);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Não foi possível conectar Meta Ads.");
              setBusy(false);
            }
          }}
        >
          {busy ? "Aguarde…" : "Conectar Meta Ads"}
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setChoosing(true);
            void sync(result.accountId);
          }}
        >
          {connected ? "Trocar conta" : "Atualizar contas"}
        </Button>
      </div>
      {(choosing || !connected) && (
        <div className="mt-4 grid gap-3">
          {result.connections.length > 1 && (
            <label className="grid gap-1 text-sm">
              Facebook conectado
              <select
                className="field"
                value={result.accountId}
                onChange={(e) => void sync(e.target.value)}
                disabled={busy}
              >
                <option value="">Selecione</option>
                {result.connections.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {result.accounts.length > 0 && (
            <label className="grid gap-1 text-sm">
              Conta de anúncios
              <select
                className="field"
                value=""
                disabled={busy}
                onChange={(e) => {
                  if (e.target.value) void sync(result.accountId, e.target.value);
                }}
              >
                <option value="">Selecione sua conta de anúncios</option>
                {result.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {a.id}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!busy && !result.accounts.length && (
            <p className="text-sm text-muted-foreground">
              Nenhuma conta de anúncios disponível. Conecte o Facebook com permissão para anúncios.
            </p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
