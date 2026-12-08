import type { FieldDef } from "@/components/kit";
import type { Product } from "./store";
import { spNow } from "./logic";
import { subtitleOptions } from "./subtitle-options";
export const PRODUCT_FIELDS: FieldDef[] = [
  { key: "nome", label: "Nome do produto" },
  { key: "link", label: "Link de afiliado Shopee", type: "url" },
  { key: "subId", label: "Sub ID" },
];
export const ETAPA_TONE: Record<string, string> = {
  Bruto: "bg-muted",
  Editado: "bg-warning-soft",
  Aprovado: "bg-success-soft text-success",
  Postado: "bg-success-soft text-success",
};
export function blankProduct(nome = "", link = "", defaults?: unknown): Product {
  return {
    id: "",
    nome,
    link,
    subId: "",
    palavra: "",
    hashtags: "",
    roteiro: "",
    etapa: "Bruto",
    data: spNow().date,
    reelLink: "",
    legendaOpcoes: subtitleOptions(defaults),
  };
}
