import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const saveStyleAnalysis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) =>
    z.object({ id: z.string().uuid(), analysis: z.string().max(20000) }).parse(v),
  )
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("style_requests")
      .select("id,user_id")
      .eq("id", data.id)
      .single();
    if (!row || row.user_id !== context.userId) throw new Error("Pedido não encontrado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("style_requests")
      .update({ analysis: data.analysis })
      .eq("id", row.id);
    if (error) throw new Error("Não foi possível salvar a análise.");
    return { saved: true };
  });
