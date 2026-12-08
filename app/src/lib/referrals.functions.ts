import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { referralDashboardSchema } from "./referrals";
export const getReferralDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("referral_dashboard");
    if (error) throw new Error("Não foi possível consultar suas indicações.");
    return referralDashboardSchema.parse(data);
  });