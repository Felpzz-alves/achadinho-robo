import { describe, expect, it } from "vitest";
import { categoryNames, subcategories, fiveHashtags, identificationSchema, identificationPatch } from "@/lib/product-taxonomy";
describe("product identification", () => {
  const result = { nome: "Blusa branca", categoria: "Moda feminina" as const, subcategoria: "Blusa", hashtags: ["#blusa", "#modafeminina", "#look", "#shopee", "#achadinhos"] };
  it("shares the requested ten categories and female-fashion subcategories", () => {
    expect(categoryNames).toEqual(["Moda feminina", "Casa e cozinha", "Beleza", "Eletrônicos", "Organização", "Infantil", "Pet", "Fitness", "Moda masculina", "Acessórios"]);
    expect(subcategories("Moda feminina")).toEqual(["Calça", "Blusa", "Vestido", "Saia", "Short", "Conjunto", "Macacão", "Lingerie", "Moda praia", "Calçado"]);
    expect(identificationSchema.safeParse({ ...result, subcategoria: "Panela" }).success).toBe(false);
  });
  it("requires exactly five distinct editable hashtags", () => {
    expect(fiveHashtags.safeParse(result.hashtags).success).toBe(true);
    expect(fiveHashtags.safeParse(result.hashtags.slice(0, 4)).success).toBe(false);
    expect(fiveHashtags.safeParse(Array(5).fill("#blusa")).success).toBe(false);
  });
  it("fills empty fields and provisional filenames without replacing client edits", () => {
    const current = { nome: "video.mp4", nome_provisorio: "video.mp4", categoria: "", subcategoria: "", hashtags: "", hashtags_list: [] };
    expect(identificationPatch(current, result)).toEqual({ nome: result.nome, categoria: result.categoria, subcategoria: result.subcategoria, hashtags: result.hashtags.join(" "), hashtags_list: result.hashtags });
    expect(identificationPatch({ ...current, nome: "Minha blusa", categoria: "Moda feminina", subcategoria: "Blusa", hashtags: "#minha", hashtags_list: ["#minha"] }, result)).toEqual({});
  });
});