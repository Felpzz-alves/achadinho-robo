import Anthropic from "@anthropic-ai/sdk";
import type { ImageBlockParam, MessageParam } from "@anthropic-ai/sdk/resources/messages";

export const AI_TEXT_ERROR = "Não foi possível gerar o texto agora. Tente de novo.";

export function jpegFrames(frames: string[]): ImageBlockParam[] {
  return frames.map((data) => ({
    type: "image",
    source: { type: "base64", media_type: "image/jpeg", data },
  }));
}

export async function generateAnthropicText(
  messages: MessageParam[],
  options: { system?: string; schema?: Record<string, unknown>; request?: Request } = {},
) {
  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) throw new Error("Configure ANTHROPIC_API_KEY para habilitar a geração de texto.");
  const client = new Anthropic({ apiKey, maxRetries: 0 });
  try {
    const response = await client.messages.create({
      model: "claude-haiku-5-5",
      // The native Messages API requires an output budget, including for plain text.
      max_tokens: 8192,
      messages,
      ...(options.system ? { system: options.system } : {}),
      output_config: {
        effort: "low",
        ...(options.schema ? { format: { type: "json_schema" as const, schema: options.schema } } : {}),
      },
    }, options.request ? { signal: options.request.signal } : {});
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
      throw new Error(AI_TEXT_ERROR);
    }
    const text = response.content.flatMap((block) => block.type === "text" ? [block.text] : []).join("");
    if (!text.trim()) throw new Error(AI_TEXT_ERROR);
    return text;
  } catch (error) {
    // Keep provider errors private; preserve denial status for the existing worker contract.
    if (error instanceof Anthropic.APIError && error.status === 403) {
      throw Object.assign(new Error(AI_TEXT_ERROR), { statusCode: 403 });
    }
    if (options.request?.signal.aborted) throw error;
    throw new Error(AI_TEXT_ERROR);
  }
}