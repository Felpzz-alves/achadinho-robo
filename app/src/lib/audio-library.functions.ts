import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const reuseLibraryAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ audioId: z.string().uuid(), productId: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("has_audio_library_access", { _user: context.userId });
    if (accessError || !allowed) throw new Error("Disponível a partir do Pro");
    const { data: audio, error: audioError } = await context.supabase.from("audio_library")
      .select("audio_path").eq("id", data.audioId).eq("approved", true).maybeSingle();
    if (audioError || !audio) throw new Error("Áudio indisponível para esta conta.");
    const { data: product, error } = await context.supabase.from("produtos")
      .update({ voice_mode: "biblioteca", audio_path: audio.audio_path })
      .eq("id", data.productId).eq("user_id", context.userId).select("id").maybeSingle();
    if (error || !product) throw new Error("Não foi possível usar o áudio neste vídeo.");
    return { audioPath: audio.audio_path };
  });