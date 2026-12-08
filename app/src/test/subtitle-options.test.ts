import { describe, expect, it } from "vitest";
import { DEFAULT_SUBTITLE_OPTIONS, subtitleOptions, subtitleOptionsSchema } from "@/lib/subtitle-options";
import { blankProduct } from "@/lib/product-fields";

describe("Subtitle options", () => {
  it("uses the exact required defaults", () => {
    expect(subtitleOptions()).toEqual({ estilo: "contorno", cor: "branco", posicao: "baixo", fonte: "moderna", maiusculas: true });
  });
  it("accepts only the four styles", () => {
    for (const estilo of ["contorno", "caixa", "destaque", "simples"]) expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, estilo }).success).toBe(true);
    expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, estilo: "neon" }).success).toBe(false);
  });
  it("accepts only the five colors", () => {
    for (const cor of ["branco", "amarelo", "verde", "rosa", "azul"]) expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, cor }).success).toBe(true);
    expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, cor: "preto" }).success).toBe(false);
  });
  it("accepts only the three positions", () => {
    for (const posicao of ["baixo", "meio", "alto"]) expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, posicao }).success).toBe(true);
    expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, posicao: "esquerda" }).success).toBe(false);
  });
  it("accepts only the three fonts", () => {
    for (const fonte of ["moderna", "classica", "elegante"]) expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, fonte }).success).toBe(true);
    expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, fonte: "comic" }).success).toBe(false);
  });
  it("requires uppercase to be boolean and rejects extra keys", () => {
    expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, maiusculas: false }).success).toBe(true);
    expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, maiusculas: "true" }).success).toBe(false);
    expect(subtitleOptionsSchema.safeParse({ ...DEFAULT_SUBTITLE_OPTIONS, extra: true }).success).toBe(false);
  });
  it("copies per-user defaults into new products without mutating shared defaults", () => {
    const defaults = { ...DEFAULT_SUBTITLE_OPTIONS, estilo: "destaque" as const, cor: "rosa" as const, maiusculas: false };
    const p = blankProduct("Blusa", "", defaults);
    expect(p.legendaOpcoes).toEqual(defaults);
    expect(p.legendaOpcoes).not.toBe(defaults);
    if (p.legendaOpcoes) p.legendaOpcoes.cor = "verde";
    expect(defaults.cor).toBe("rosa");
    expect(blankProduct().legendaOpcoes?.cor).toBe("branco");
  });
});