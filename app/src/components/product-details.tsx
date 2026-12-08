import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { WandSparkles, Copy, Link as LinkIcon } from "lucide-react";
import { Link, useRouteContext } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { FormFields } from "./kit";
import { Button } from "./ui/button";
import { PRODUCT_FIELDS } from "@/lib/product-fields";
import { categoryNames, subcategories } from "@/lib/product-taxonomy";
import { generateWriting } from "@/lib/secure.functions";
import type { Product } from "@/lib/store";
import { generateAffiliateLink, shopeeCredentialQuery } from "@/lib/shopee.functions";
import { refreshData } from "@/lib/v2-data";

export function ProductDetails({ product, onChange, save }: { product: Product; onChange: (p: Product) => void; save?: (p: Product) => Promise<void> }) {
  const writing = useServerFn(generateWriting);
  const generateLink = useServerFn(generateAffiliateLink);
  const { user } = useRouteContext({ from: "/_authenticated" });
  const shopee = useQuery(shopeeCredentialQuery(user.id));
  const [linkBusy, setLinkBusy] = useState(false);
  async function affiliateLink() {
    if (!save || !product.id) return;
    setLinkBusy(true);
    try {
      await save(product);
      const result = await generateLink({ data: { productId: product.id } });
      onChange({ ...product, ...result });
      await refreshData();
      toast.success("Link de afiliado gerado");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerar o link de afiliado.");
    } finally {
      setLinkBusy(false);
    }
  }
  const [busy, setBusy] = useState(false);
  const tags = product.hashtagsList ?? product.hashtags.split(/\s+/).filter(Boolean);
  function setTags(next: string[]) { onChange({ ...product, hashtagsList: next, hashtags: next.join(" ") }); }
  return <div className="grid gap-4">
    <div className="grid gap-3">
      {PRODUCT_FIELDS.map((field) => field.key !== "link"
        ? <FormFields key={field.key} fields={[field]} value={product} onChange={(v) => onChange(v as Product)} />
        : <div key={field.key} className="grid min-w-0 gap-2">
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1"><FormFields fields={[field]} value={product} onChange={(v) => onChange(v as Product)} /></div>
            {shopee.data?.connected ? <Button variant="outline" size="sm" className="shrink-0" disabled={linkBusy || !save || !product.id || !product.link} onClick={() => void affiliateLink()}><LinkIcon className="size-4" />{linkBusy ? "Gerando…" : "Gerar link de afiliado"}</Button>
              : <Button asChild variant="outline" size="sm" className="h-auto min-h-8 max-w-full whitespace-normal py-2 text-center" disabled={shopee.isPending}><Link to="/conectar-contas">{shopee.isPending ? "Consultando conexão…" : shopee.isError ? "Confira sua conexão Shopee" : "Conecte a API de afiliado da Shopee"}</Link></Button>}
          </div>
          {product.linkAfiliado && <div className="flex min-w-0 items-center gap-2">
            <input className="field min-w-0 flex-1 !h-8 !min-h-8 !py-0 !text-sm" aria-label="Link de afiliado gerado" readOnly value={product.linkAfiliado} />
            <Button size="icon" variant="outline" className="size-8 shrink-0" aria-label="Copiar link de afiliado" title="Copiar link de afiliado" onClick={() => void navigator.clipboard.writeText(product.linkAfiliado ?? "").then(() => toast.success("Link copiado!")).catch(() => toast.error("Não foi possível copiar o link."))}><Copy className="size-4" /></Button>
          </div>}
        </div>)}
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="grid gap-2 text-sm">Categoria<select className="field" value={product.categoria ?? ""} onChange={(e) => onChange({ ...product, categoria: e.target.value, subcategoria: "" })}><option value="">Selecionar categoria</option>{categoryNames.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="grid gap-2 text-sm">Subcategoria<select className="field" value={product.subcategoria ?? ""} disabled={!product.categoria} onChange={(e) => onChange({ ...product, subcategoria: e.target.value })}><option value="">Selecionar subcategoria</option>{subcategories(product.categoria ?? "").map((c) => <option key={c}>{c}</option>)}</select></label>
    </div>
    <div><p className="mb-2 text-sm">Hashtags · {tags.filter(Boolean).length} de 5</p><div className="flex flex-wrap gap-2">{Array.from({ length: 5 }, (_, i) => <input key={i} aria-label={`Hashtag ${i + 1}`} className="field w-40 rounded-full text-xs" value={tags[i] ?? ""} placeholder="#hashtag" onChange={(e) => { const next = Array.from({ length: 5 }, (_, n) => tags[n] ?? ""); next[i] = e.target.value.replace(/\s/g, ""); setTags(next); }} />)}</div></div>
    <Button variant="outline" disabled={busy || !product.id || !save} onClick={() => { if (!save) return; setBusy(true); void save(product).then(() => writing({ data: { kind: "hashtags", productId: product.id } })).then((r) => setTags(r.text.split(/\s+/))).catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível gerar hashtags.")).finally(() => setBusy(false)); }}><WandSparkles />{busy ? "Gerando…" : "Gerar 5 melhores hashtags"}</Button>
  </div>;
}