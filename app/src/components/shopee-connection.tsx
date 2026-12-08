import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { deleteShopeeCredential, saveShopeeCredential, shopeeCredentialQuery } from "@/lib/shopee.functions";

export function ShopeeConnection({ userId }: { userId: string }) {
  const query = shopeeCredentialQuery(userId);
  const status = useQuery(query);
  const queryClient = useQueryClient();
  const save = useServerFn(saveShopeeCredential);
  const remove = useServerFn(deleteShopeeCredential);
  const [appId, setAppId] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(disconnect = false) {
    setBusy(true);
    try {
      const result = disconnect ? await remove() : await save({ data: { appId, secret } });
      queryClient.setQueryData(query.queryKey, result);
      setAppId("");
      setSecret("");
      toast.success(disconnect ? "Shopee desconectada" : "Credenciais Shopee guardadas com segurança");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar a conexão Shopee.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="card min-w-0">
    <div className="flex items-center gap-3"><ShoppingBag className="shrink-0 text-primary" /><h2 className="text-lg font-semibold">API de afiliado Shopee</h2></div>
    <span className={`chip mt-4 ${status.data?.connected ? "bg-success-soft text-success" : ""}`}>{status.isPending ? "Consultando…" : status.isError ? "Conexão indisponível" : status.data?.connected ? "Credenciais salvas" : "Aguardando conexão"}</span>
    <div className="mt-4 grid gap-3">
      <label className="grid min-w-0 gap-2 text-sm">AppId<input className="field min-w-0" inputMode="numeric" autoComplete="off" value={appId} onChange={(e) => setAppId(e.target.value)} disabled={busy} /></label>
      <label className="grid min-w-0 gap-2 text-sm">Secret<input className="field min-w-0" type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} disabled={busy} /></label>
    </div>
    <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" disabled={busy || !appId.trim() || secret.trim().length < 8} onClick={() => void run()}>{busy ? "Aguarde…" : "Salvar credenciais"}</Button>{status.data?.connected && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(true)}>Desconectar</Button>}</div>
    <p className="mt-3 flex items-center gap-1 text-[11px] text-muted-foreground"><LockKeyhole className="size-3 shrink-0" />Criptografadas e guardadas somente no servidor.</p>
  </section>;
}