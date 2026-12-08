// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cleanHeadline, cleanScriptVariations, jpegFrameSchema, MAX_FRAME_BYTES, scriptPrompt, scriptKeyword, narrationPrice } from "@/lib/editing-text";
import { workerRequestSchema } from "@/lib/worker-api.server";

const product = { nome: "Vestido leve", palavra: "VESTIDO", categoria: "Moda", beneficios: "Tecido leve, caimento solto, toque macio" };
const narration = "Esse vestido mudou meu look. Ele é um vestido de tecido leve, com caimento solto e toque macio, perfeito para combinar com suas peças favoritas. A modelagem confortável deixa você à vontade e traz praticidade para escolher o visual. Comenta VESTIDO que eu te mando o link no direct!";
const jpeg = (size: number) => {
  const bytes = new Uint8Array(size);
  bytes.set([255, 216, 255]);
  bytes.set([255, 217], size - 2);
  return Buffer.from(bytes).toString("base64");
};

describe("worker headline validation", () => {
  it("strips markdown, straight/curly quotes and hashtags from a single hook", () => {
    expect(cleanHeadline({ text: '**“Achei a blusa mais linda da Shopee”** #', emojis: "👚✨" }))
      .toEqual({ text: "Achei a blusa mais linda da Shopee", emojis: "👚✨" });
  });
  it("enforces at most 60 characters", () => {
    expect(() => cleanHeadline({ text: "x".repeat(60), emojis: "✨" })).not.toThrow();
    expect(() => cleanHeadline({ text: "x".repeat(61), emojis: "✨" })).toThrow();
  });
  it("enforces at most 8 words", () => {
    expect(() => cleanHeadline({ text: "Esse vestido lindo leve macio mudou meu look", emojis: "👗" })).not.toThrow();
    expect(() => cleanHeadline({ text: "Esse vestido lindo leve macio mudou meu look hoje", emojis: "👗" })).toThrow();
  });
  it("rejects numbers, prices and discounts", () => {
    for (const text of ["Vestido por R$ 20", "Blusa com desconto", "Esse vestido custa dez reais", "Blusa por preço especial"]) {
      expect(() => cleanHeadline({ text, emojis: "👗" })).toThrow();
    }
  });
  it("requires one or two actual emojis, kept separate from text", () => {
    for (const emojis of ["", "moda", "👚✨💜", "👗3"]) expect(() => cleanHeadline({ text: "Esse vestido mudou meu look", emojis })).toThrow();
    expect(() => cleanHeadline({ text: "Esse vestido mudou meu look 👗", emojis: "✨" })).toThrow();
  });
  it("accepts 1–4 frames, each at most 400 KB decoded", () => {
    const body = { op: "headline", product_id: "12345678-1234-1234-1234-123456789abc" };
    expect(jpegFrameSchema.safeParse(jpeg(MAX_FRAME_BYTES)).success).toBe(true);
    expect(jpegFrameSchema.safeParse(jpeg(MAX_FRAME_BYTES + 1)).success).toBe(false);
    for (const count of [0, 1, 4, 5]) expect(workerRequestSchema.safeParse({ ...body, frames: Array(count).fill(jpeg(10)) }).success).toBe(count >= 1 && count <= 4);
  });
  it("rejects data prefixes, invalid base64, non-JPEG data and invalid product IDs", () => {
    for (const frame of [`data:image/jpeg;base64,${jpeg(10)}`, "!!!!", btoa("not a JPEG")]) expect(jpegFrameSchema.safeParse(frame).success).toBe(false);
    expect(workerRequestSchema.safeParse({ op: "headline", product_id: "not-a-uuid", frames: [jpeg(10)] }).success).toBe(false);
  });
});

describe("plain narration variations", () => {
  it("uses subcategory before uppercase product name for an empty CTA keyword", () => {
    expect(scriptKeyword({ nome: "Blusa branca", palavra: "", subcategoria: "Blusa" })).toBe("BLUSA");
    expect(scriptKeyword({ nome: "Blusa branca", palavra: "PROMO", subcategoria: "Blusa" })).toBe("PROMO");
  });
  it("includes the exact authorized Brazilian price once only when opted in", () => {
    const priced = { ...product, falar_preco: true, preco: 21.99 };
    const text = narration.replace("perfeito para combinar com suas peças favoritas", "por apenas R$ 21,99");
    expect(narrationPrice(priced)).toBe("por apenas R$ 21,99");
    expect(cleanScriptVariations(text, priced, { variations: 1 })).toBe(text);
    expect(() => cleanScriptVariations(text, { ...priced, falar_preco: false }, { variations: 1 })).toThrow();
    expect(() => cleanScriptVariations(narration, priced, { variations: 1 })).toThrow();
    expect(() => cleanScriptVariations(text.replace("21,99", "22,99"), priced, { variations: 1 })).toThrow();
    expect(() => cleanScriptVariations(text.replace("Ele é", "por apenas R$ 21,99 Ele é"), priced, { variations: 1 })).toThrow();
    expect(narrationPrice({ falar_preco: true, preco: 0 })).toBe("");
  });
  it("removes angle labels, markdown and quotes while preserving three separators", () => {
    const input = ["Desejo", "Prova social", "Conforto"].map((label) => `**${label}**\n“${narration}”`).join("\n---\n");
    expect(cleanScriptVariations(input, product)).toBe(Array(3).fill(narration).join("\n---\n"));
  });
  it("enforces 45–55 words per variation", () => {
    expect(narration.split(/\s+/)).toHaveLength(49);
    const start = "Esse vestido mudou meu look.";
    const ending = "Comenta VESTIDO que eu te mando o link no direct!";
    for (const words of [44, 45, 55, 56]) {
      const candidate = `${start} ${Array(words - start.split(/\s+/).length - ending.split(/\s+/).length).fill("leve").join(" ")} ${ending}`;
      expect(candidate.split(/\s+/)).toHaveLength(words);
      if (words < 45 || words > 55) expect(() => cleanScriptVariations(Array(3).fill(candidate).join("\n---\n"), product)).toThrow();
      else expect(() => cleanScriptVariations(Array(3).fill(candidate).join("\n---\n"), product)).not.toThrow();
    }
  });
  it("always ends with the product keyword CTA", () => {
    const result = cleanScriptVariations(Array(3).fill(narration).join("\n---\n"), { nome: "Blusa", palavra: "ALFAIATARIA 21" });
    for (const variation of result.split("\n---\n")) expect(variation.endsWith("Comenta ALFAIATARIA 21 que eu te mando o link no direct!")).toBe(true);
  });
  it("uses the uppercase product name when palavra is empty", () => {
    const result = cleanScriptVariations(Array(3).fill(narration).join("\n---\n"), { nome: "Blusa leve", palavra: " " });
    expect(result.split("\n---\n").every((text) => text.endsWith("Comenta BLUSA LEVE que eu te mando o link no direct!"))).toBe(true);
  });
  it("requires three variations and a short first-sentence hook without emojis", () => {
    expect(() => cleanScriptVariations(narration, product)).toThrow();
    expect(() => cleanScriptVariations(Array(3).fill(narration.replace("Esse vestido mudou meu look.", "Esse vestido lindo leve macio maravilhoso mudou meu look hoje.")).join("\n---\n"), product)).toThrow();
    expect(() => cleanScriptVariations(Array(3).fill(narration.replace("look.", "look 👗.")).join("\n---\n"), product)).toThrow();
  });
  it("supplies only product identity and known benefits as prompt context", () => {
    const prompt = scriptPrompt(product);
    expect(prompt).toContain(JSON.stringify(product));
    expect(prompt).toContain("Comenta VESTIDO que eu te mando o link no direct!");
  });
  it("keeps all four supported direction tags, allowing at most two", () => {
    for (const tag of ["[excited]", "[laughs softly]", "[impressed]", "[playful]"]) {
      const text = `${tag} ${narration.replace("Ele é", "[impressed] Ele é")}`;
      expect(cleanScriptVariations(text, product, { variations: 1 })).toBe(text);
    }
    expect(() => cleanScriptVariations(`[excited] [impressed] [playful] ${narration}`, product, { variations: 1 })).toThrow();
    for (const tag of ["[whispers]", "[excited", "excited]"]) {
      expect(() => cleanScriptVariations(`${tag} ${narration}`, product, { variations: 1 })).toThrow();
    }
  });
  it("ignores tags in the 45–55 spoken-word bounds", () => {
    for (const count of [44, 45, 55, 56]) {
      const text = `[laughs softly] Esse vestido mudou meu look. [excited] ${Array(count - 15).fill("leve").join(" ")} Comenta VESTIDO que eu te mando o link no direct!`;
      if (count === 44 || count === 56) expect(() => cleanScriptVariations(text, product, { variations: 1 })).toThrow();
      else expect(cleanScriptVariations(text, product, { variations: 1 })).toBe(text);
    }
  });
  it("ignores leading tags when checking the first sentence's eight-word limit", () => {
    const hook = "Achei a blusa mais linda da Shopee!";
    const text = `[laughs softly] ${narration.replace("Esse vestido mudou meu look.", hook)}`;
    expect(cleanScriptVariations(text, product, { variations: 1 })).toBe(text);
    expect(() => cleanScriptVariations(text.replace(hook, "Achei a blusa mais linda e confortável da Shopee!"), product, { variations: 1 })).toThrow();
  });
  it("validates a single narration and preserves an exact supplied opening hook", () => {
    const hook = "Esse vestido mudou meu look.";
    expect(cleanScriptVariations(narration, product, { variations: 1, hook })).toBe(narration);
    for (const text of [`[excited] ${narration}`, narration.replace(hook, "Achei o vestido mais lindo da Shopee!")]) {
      expect(() => cleanScriptVariations(text, product, { variations: 1, hook })).toThrow();
    }
    expect(() => cleanScriptVariations(`${narration}\n---\n${narration}`, product, { variations: 1 })).toThrow();
    const unpunctuated = "Esse vestido mudou meu look";
    expect(cleanScriptVariations(narration.replace(hook, `${unpunctuated}!`), product, { variations: 1, hook: unpunctuated })).toContain(`${unpunctuated}!`);
  });
  it("rejects emojis even with allowed direction tags", () => {
    expect(() => cleanScriptVariations(`[excited] ${narration.replace("Ele é", "👗 Ele é")}`, product, { variations: 1 })).toThrow();
  });
});