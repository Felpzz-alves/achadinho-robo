import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const idsSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).strict();
export const deleteRawVideos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => idsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const ids = [...new Set(data.ids)];
    const { data: owned, error: ownerError } = await context.supabase.from("produtos").select("id").eq("user_id", context.userId).in("id", ids);
    if (ownerError || !owned || owned.length !== ids.length) throw new Error("Vídeo não encontrado na sua conta.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: reserved, error } = await supabaseAdmin.rpc("reserve_raw_video_deletion", { _owner: context.userId, _ids: ids });
    if (error) {
      if (error.message.includes("processamento")) throw new Error("Vídeo em processamento. Aguarde a edição terminar.");
      throw new Error("Não foi possível excluir. Selecione apenas vídeos brutos ou na fila de edição.");
    }
    const rows = z.array(z.object({ id: z.string().uuid(), raw_path: z.string(), preview_path: z.string(), final_path: z.string() })).parse(reserved);
    const paths = [...new Set(rows.flatMap((row) => [row.raw_path, row.preview_path, row.final_path]).filter(Boolean))];
    if (paths.some((path) => !path.startsWith(`${context.userId}/`) || path.split("/").some((part) => part === "." || part === ".."))) throw new Error("Arquivo não pertence à sua conta.");
    // Preserve any media path still referenced by the narration library or another product.
    async function otherProductPaths() {
      const protectedFiles: string[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data: page, error: pageError } = await supabaseAdmin.from("produtos").select("id,raw_path,preview_path,final_path,audio_path").eq("user_id", context.userId).order("id").range(offset, offset + 999);
        if (pageError) throw new Error("Não foi possível conferir os arquivos. Tente excluir novamente.");
        protectedFiles.push(...page.filter((p) => !ids.includes(p.id)).flatMap((p) => [p.raw_path, p.preview_path, p.final_path, p.audio_path]));
        if (page.length < 1000) return protectedFiles;
      }
    }
    const [{ data: audio, error: audioError }, { data: remaining, error: remainingError }] = await Promise.all([
      supabaseAdmin.from("audio_library").select("audio_path").in("audio_path", paths),
      otherProductPaths().then((data) => ({ data, error: null })),
    ]);
    if (audioError || remainingError) throw new Error("Não foi possível conferir os arquivos. Tente excluir novamente.");
    const protectedPaths = new Set([...(audio ?? []).map((a) => a.audio_path), ...(remaining ?? [])]);
    const removable = paths.filter((path) => !protectedPaths.has(path));
    if (removable.length) {
      const { error: storageError } = await supabaseAdmin.storage.from("affiliate-media").remove(removable);
      if (storageError) throw new Error("Não foi possível remover os arquivos. Tente excluir novamente.");
    }
    const { data: removed, error: deleteError } = await supabaseAdmin.rpc("finish_raw_video_deletion", { _owner: context.userId, _ids: ids });
    if (deleteError) throw new Error("Não foi possível concluir a exclusão. Tente novamente.");
    return { removed };
  });