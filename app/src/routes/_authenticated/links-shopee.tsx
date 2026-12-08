import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, ExternalLink, Link2, Save, Search, Sparkles } from "lucide-react";
import { PageHeader, seo } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { useStore, type Product } from "@/lib/store";
import { brl } from "@/lib/logic";
import { productDisplayName } from "@/lib/product-workflow";
import { refreshData } from "@/lib/v2-data";
import { ensureShopeeSubIds, saveShopeeProductLink, shopeeCredentialQuery, suggestShopeeProducts } from "@/lib/shopee.functions";
import type { ShopeeOffer } from "@/lib/shopee.server";

export const Route = createFileRoute("/_authenticated/links-shopee")({
  head: () => seo("Links Shopee", "Organize os links dos produtos postados e agendados, gere Sub IDs únicos e receba sugestões de anúncios Shopee."),
  component: ShopeeLinks,
});

function moment(product: Product) {
  const raw = product.scheduledFor || product.postarEm || product.data;
  if (!raw) return { date: null as Date | null, time: false };
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { date: new Date(`${raw}T12:00:00-03:00`), time: false };
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(raw)) return { date: new Date(`${raw.replace(" ", "T")}:00-03:00`), time: true };
  const date = new Date(raw);
  return { date: Number.isNaN(date.getTime()) ? null : date, time: true };
}

function momentLabel(product: Product) {
  const { date, time } = moment(product);
  if (!date) return "Data pendente";
  const parts = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: time ? "2-digit" : undefined, hourCycle: "h23" }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("day")}/${value("month")}, ${time ? `${value("hour")}h` : "—"}`;
}

function ShopeeLinks() {
  const { user } = Route.useRouteContext();
  const s = useStore();
  const shopee = useQuery(shopeeCredentialQuery(user.id));
  const ensure = useServerFn(ensureShopeeSubIds);
  const saveLink = useServerFn(saveShopeeProductLink);
  const suggest = useServerFn(suggestShopeeProducts);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [subIds, setSubIds] = useState<Record<string, string>>({});
  const [subError, setSubError] = useState("");
  const [subAttempt, setSubAttempt] = useState(0);
  const [busyLink, setBusyLink] = useState("");
  const [suggesting, setSuggesting] = useState("");
  const [offers, setOffers] = useState<Record<string, ShopeeOffer[]>>({});
  const [openOffers, setOpenOffers] = useState("");
  const requested = useRef("");

  const products = useMemo(() => s.products.filter((product) => product.etapa === "Postado" || !!(product.scheduledFor && product.zernioPostId)).sort((a, b) => {
    const left = moment(a).date?.getTime() ?? Number.POSITIVE_INFINITY;
    const right = moment(b).date?.getTime() ?? Number.POSITIVE_INFINITY;
    return left - right || a.nome.localeCompare(b.nome, "pt-BR");
  }), [s.products]);
  const missingKey = products.filter((product) => !product.subId.trim() && !subIds[product.id]).map((product) => product.id).join(",");

  useEffect(() => {
    if (!missingKey) return;
    const requestKey = `${missingKey}:${subAttempt}`;
    if (requested.current === requestKey) return;
    requested.current = requestKey;
    let active = true;
    setSubError("");
    void ensure({ data: { productIds: missingKey.split(",") } }).then(async (result) => {
      if (!active) return;
      setSubIds((current) => ({ ...current, ...result.subIds }));
      await refreshData();
    }).catch((error: unknown) => {
      if (!active) return;
      const message = error instanceof Error ? error.message : "Não foi possível gerar os Sub IDs.";
      setSubError(message);
      toast.error(message);
    });
    return () => { active = false; };
  }, [ensure, missingKey, subAttempt]);

  async function copy(value: string, message: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(message);
    } catch {
      toast.error("Não foi possível copiar.");
    }
  }

  async function persistLink(product: Product, value: string) {
    setBusyLink(product.id);
    try {
      const result = await saveLink({ data: { productId: product.id, link: value } });
      setDrafts((current) => ({ ...current, [product.id]: result.link }));
      await refreshData();
      toast.success("Link do produto salvo.");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o link.");
      return false;
    } finally {
      setBusyLink("");
    }
  }

  async function findOffers(product: Product) {
    if (openOffers === product.id) { setOpenOffers(""); return; }
    setSuggesting(product.id);
    try {
      const result = await suggest({ data: { productId: product.id } });
      setOffers((current) => ({ ...current, [product.id]: result.offers }));
      setOpenOffers(product.id);
      if (!result.offers.length) toast.info("Nenhuma sugestão encontrada para este produto.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível buscar sugestões.");
    } finally {
      setSuggesting("");
    }
  }

  const withLink = products.filter((product) => product.link.trim()).length;
  return <>
    <PageHeader title="Links Shopee" subtitle="Links e Sub IDs dos seus Reels postados e programados." />
    <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
      <p className="text-sm"><strong className="text-xl tabular-nums">{withLink}</strong> de {products.length} com link</p>
      {!shopee.data?.connected && <p className="text-xs text-muted-foreground"><Link to="/conectar-contas" className="text-primary underline">Conecte a API de afiliado da Shopee para receber sugestões</Link></p>}
    </div>
    {subError && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-danger-soft p-3 text-sm"><span>{subError}</span><Button size="sm" variant="outline" onClick={() => setSubAttempt((value) => value + 1)}>Tentar novamente</Button></div>}
    {!products.length ? <div className="card p-6 text-sm text-muted-foreground">Nenhum produto postado ou programado ainda.</div> : <div className="grid gap-4">{products.map((product) => {
      const link = drafts[product.id] ?? product.link;
      const subId = subIds[product.id] ?? product.subId;
      const productOffers = offers[product.id] ?? [];
      return <article key={product.id} className="card grid min-w-0 gap-4 p-4">
        <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">{momentLabel(product)}</p>
            <h2 className="mt-1 line-clamp-2 break-words font-semibold" title={product.nome}>{productDisplayName(product.nome)}</h2>
            {product.etapa === "Postado" && /^https:\/\//i.test(product.reelLink) && <a href={product.reelLink} target="_blank" rel="noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs text-primary"><span className="truncate">Link do Reel</span><ExternalLink className="size-3 shrink-0" /></a>}
          </div>
          <span className={`chip shrink-0 whitespace-nowrap ${product.link.trim() ? "bg-success-soft text-success" : ""}`}>{product.link.trim() ? "Pronto" : "Falta link"}</span>
        </header>

        <div className="grid min-w-0 gap-2">
          <label htmlFor={`link-${product.id}`} className="text-sm font-medium">Link do produto na Shopee</label>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <input id={`link-${product.id}`} aria-label={`Link do produto na Shopee: ${product.nome}`} type="url" inputMode="url" className="field min-w-0 flex-1 !h-8 !min-h-8 !py-0 !text-sm" placeholder="https://shopee.com.br/..." value={link} onChange={(event) => setDrafts((current) => ({ ...current, [product.id]: event.target.value }))} />
            <div className="flex shrink-0 gap-2">
              <Button size="sm" className="h-8 flex-1 sm:flex-none" disabled={busyLink === product.id || !link.trim()} onClick={() => void persistLink(product, link)}><Save />{busyLink === product.id ? "Salvando…" : "Salvar"}</Button>
              <Button size="sm" variant="outline" className="h-8 flex-1 sm:flex-none" disabled={!link.trim()} onClick={() => void copy(link, "Link copiado!")}><Copy />Copiar</Button>
            </div>
          </div>
        </div>

        <div className="grid min-w-0 gap-2">
          <label htmlFor={`sub-${product.id}`} className="text-sm font-medium">Sub ID</label>
          <div className="flex min-w-0 gap-2">
            <input id={`sub-${product.id}`} aria-label={`Sub ID: ${product.nome}`} readOnly className="field min-w-0 flex-1 !h-8 !min-h-8 !py-0 !text-sm" placeholder="Gerando Sub ID único…" value={subId} />
            <Button size="sm" variant="outline" className="h-8 shrink-0" disabled={!subId} onClick={() => void copy(subId, "Sub ID copiado!")}><Copy />Copiar</Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button asChild size="sm" variant="outline" className="h-8"><a href={`https://shopee.com.br/search?keyword=${encodeURIComponent(product.nome)}`} target="_blank" rel="noreferrer"><Search />Buscar na Shopee</a></Button>
          {shopee.data?.connected && <Button size="sm" variant="outline" className="h-8" disabled={suggesting === product.id} onClick={() => void findOffers(product)}><Sparkles />{suggesting === product.id ? "Buscando…" : "Sugerir anúncios"}</Button>}
        </div>

        {openOffers === product.id && productOffers.length > 0 && <div className="grid gap-3 sm:grid-cols-3">{productOffers.map((offer) => {
          const highlight = offer.commission >= 10 && offer.price >= 80;
          return <button type="button" key={offer.productLink} disabled={busyLink === product.id} className={`min-w-0 rounded-lg border p-3 text-left transition-colors ${highlight ? "border-success bg-success-soft" : "border-border bg-card"}`} onClick={() => { void persistLink(product, offer.productLink).then((saved) => { if (saved) setOpenOffers(""); }); }}>
            <div className="flex min-w-0 gap-3">
              {offer.imageUrl ? <img src={offer.imageUrl} alt="" className="size-16 shrink-0 rounded-md object-cover" loading="lazy" /> : <div className="grid size-16 shrink-0 place-items-center rounded-md bg-secondary"><Link2 className="size-5 text-muted-foreground" /></div>}
              <div className="min-w-0"><p className="line-clamp-2 text-sm font-medium" title={offer.name}>{offer.name}</p><p className="mt-1 text-lg font-semibold tabular-nums">{brl(offer.price)}</p></div>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div><dt className="text-muted-foreground">Comissão</dt><dd className={`mt-0.5 font-semibold tabular-nums ${highlight ? "text-success" : ""}`}>{offer.commission.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</dd></div>
              <div><dt className="text-muted-foreground">Vendas</dt><dd className="mt-0.5 font-semibold tabular-nums">{offer.sales.toLocaleString("pt-BR")}</dd></div>
              <div><dt className="text-muted-foreground">Nota</dt><dd className="mt-0.5 font-semibold tabular-nums">{offer.rating.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</dd></div>
            </dl>
          </button>;
        })}</div>}
      </article>;
    })}</div>}
  </>;
}
