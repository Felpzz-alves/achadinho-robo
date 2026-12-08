import { cleanScriptVariations, scriptPrompt, type WritingProduct } from "../editing-text";
import { generateAnthropicText, jpegFrames } from "./anthropic.server";

export async function generateNarration(product: WritingProduct, frames: string[], hook?: string, request?: Request) {
  const options = { variations: 1 as const, ...(hook ? { hook } : {}) };
  const text = await generateAnthropicText([{ role: "user", content: [
    { type: "text", text: "Observe estes frames e escreva a narração do produto real seguindo o padrão solicitado." },
    ...jpegFrames(frames),
  ] }], { system: scriptPrompt(product, options), ...(request ? { request } : {}) });
  return { text: cleanScriptVariations(text, product, options) };
}
