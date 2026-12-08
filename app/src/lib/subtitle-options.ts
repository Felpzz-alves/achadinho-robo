import { z } from "zod";

export const subtitleOptionsSchema = z.object({
  estilo: z.enum(["contorno", "caixa", "destaque", "simples"]),
  cor: z.enum(["branco", "amarelo", "verde", "rosa", "azul"]),
  posicao: z.enum(["baixo", "meio", "alto"]),
  fonte: z.enum(["moderna", "classica", "elegante"]),
  maiusculas: z.boolean(),
}).strict();
export type SubtitleOptions = z.infer<typeof subtitleOptionsSchema>;
export const DEFAULT_SUBTITLE_OPTIONS: Readonly<SubtitleOptions> = Object.freeze({
  estilo: "contorno", cor: "branco", posicao: "baixo", fonte: "moderna", maiusculas: true,
});
export function subtitleOptions(value?: unknown): SubtitleOptions {
  const parsed = subtitleOptionsSchema.safeParse(value);
  return { ...(parsed.success ? parsed.data : DEFAULT_SUBTITLE_OPTIONS) };
}