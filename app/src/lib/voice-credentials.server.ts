import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { hasHouseVoice } from "./plans";

// Conta do dono cuja chave ElevenLabs é usada como "voz incluída" nos planos Max e Studio.
// Numa instalação nova, coloque em VOZ_INCLUIDA_USER_ID o ID do seu usuário (Supabase → Authentication → Users).
export const HOUSE_VOICE_USER_ID = (process.env["VOZ_INCLUIDA_USER_ID"] ?? "").trim() || "580f8036-d934-4f33-99f0-50c68244862e";

// Called only after worker authorization or authenticated server middleware.
export async function voiceCredential(admin: SupabaseClient<Database>, userId: string) {
  const { data: subscription, error } = await admin.from("subscriptions")
    .select("plan,status,trial_ends_at,sem_limite,current_period_end,billing_source").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Voice subscription lookup failed");
  const candidates = hasHouseVoice(subscription) && userId !== HOUSE_VOICE_USER_ID
    ? [HOUSE_VOICE_USER_ID, userId] : [userId];
  for (const candidate of candidates) {
    const { data, error: credentialError } = await admin.from("user_credentials")
      .select("ciphertext").eq("user_id", candidate).maybeSingle();
    if (credentialError) throw new Error("Voice credential lookup failed");
    if (data?.ciphertext) return data;
  }
  return null;
}