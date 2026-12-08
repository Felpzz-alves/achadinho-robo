import { z } from "zod";

export const PRODUCT_CATEGORIES = {
  "Moda feminina": ["Calça", "Blusa", "Vestido", "Saia", "Short", "Conjunto", "Macacão", "Lingerie", "Moda praia", "Calçado"],
  "Casa e cozinha": ["Utensílio", "Panela", "Louça", "Limpeza", "Decoração", "Eletrodoméstico"],
  "Beleza": ["Maquiagem", "Cabelo", "Cuidados com a pele", "Unhas", "Perfume"],
  "Eletrônicos": ["Celular", "Fone", "Carregador", "Informática", "Acessório eletrônico"],
  "Organização": ["Organizador", "Caixa", "Prateleira", "Cabide", "Bolsa organizadora"],
  "Infantil": ["Roupa infantil", "Brinquedo", "Bebê", "Material escolar"],
  "Pet": ["Brinquedo pet", "Cama pet", "Comedouro", "Higiene pet", "Acessório pet"],
  "Fitness": ["Roupa fitness", "Equipamento", "Garrafa", "Acessório fitness"],
  "Moda masculina": ["Calça", "Camisa", "Camiseta", "Short", "Conjunto", "Calçado"],
  "Acessórios": ["Bolsa", "Bijuteria", "Óculos", "Relógio", "Cinto", "Chapéu"],
} as const;
export type ProductCategory = keyof typeof PRODUCT_CATEGORIES;
export const categoryNames = Object.keys(PRODUCT_CATEGORIES) as ProductCategory[];
export function subcategories(category: string): readonly string[] {
  return category in PRODUCT_CATEGORIES ? PRODUCT_CATEGORIES[category as ProductCategory] : [];
}
export const hashtagSchema = z.string().trim().regex(/^#[\p{L}\p{N}_]{1,60}$/u);
export const fiveHashtags = z.array(hashtagSchema).length(5).refine((tags) => new Set(tags.map((t) => t.toLocaleLowerCase("pt-BR"))).size === 5, "Use cinco hashtags diferentes.");
export const identificationOutputSchema = z.object({ nome: z.string(), categoria: z.enum(categoryNames as [ProductCategory, ...ProductCategory[]]), subcategoria: z.string(), hashtags: z.array(z.string()) }).strict();
export const identificationSchema = identificationOutputSchema.superRefine((data, ctx) => {
  if (!data.nome.trim() || data.nome.length > 150 || !subcategories(data.categoria).includes(data.subcategoria) || !fiveHashtags.safeParse(data.hashtags).success) {
    ctx.addIssue({ code: "custom", message: "Identificação fora das categorias ou hashtags permitidas." });
  }
});
export function identificationPatch(current: { nome: string; nome_provisorio: string; categoria: string; subcategoria: string; hashtags: string; hashtags_list: string[] }, result: z.infer<typeof identificationSchema>) {
  return {
    ...(current.nome === "" || current.nome === current.nome_provisorio ? { nome: result.nome } : {}),
    ...(current.categoria === "" ? { categoria: result.categoria } : {}),
    ...(current.subcategoria === "" ? { subcategoria: result.subcategoria } : {}),
    ...(current.hashtags === "" && current.hashtags_list.length === 0 ? { hashtags_list: result.hashtags, hashtags: result.hashtags.join(" ") } : {}),
  };
}