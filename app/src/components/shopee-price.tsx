import { Toggle } from "./v2-ui";
import type { Product } from "@/lib/store";
import { priceDigits, priceDisplay } from "@/lib/product-workflow";
export function ShopeePrice({ product, onChange }: { product: Product; onChange: (p: Product) => void; save: (p: Product) => Promise<void> }) {
  return (
    <section className="border-t border-border pt-4">
      <h2 className="mb-3 text-base font-semibold">Preço do produto</h2>
      <Toggle label="Falar o preço" checked={product.falarPreco ?? false} onChange={(falarPreco) => onChange({ ...product, falarPreco })} />
      <label className="mt-3 grid max-w-xs gap-1 text-xs text-muted-foreground">
        Preço (R$)
        <div className="relative min-w-0"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm">R$</span><input aria-label="Preço do produto" className="field !h-8 !min-h-8 !py-0 !pl-10 !text-sm tabular-nums" inputMode="numeric" placeholder="0,00" value={priceDisplay(product.preco)} onChange={(e) => onChange({ ...product, preco: priceDigits(e.target.value), precoAtualizadoEm: new Date().toISOString() })} /></div>
      </label>
      {product.precoAtualizadoEm && <p className="mt-2 text-xs text-muted-foreground">Atualizado em {new Date(product.precoAtualizadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>}
      <p className="mt-3 text-xs text-muted-foreground">Preço informado manualmente.</p>
    </section>
  );
}
