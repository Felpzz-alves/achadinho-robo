import { z } from "zod";
import { zernioRequest, profileSchema } from "./zernio.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
export async function ownedAdsProfile(
  client: SupabaseClient<Database>,
  userId: string,
  key: string,
  create = false,
) {
  const { data, error } = await client
    .from("profiles")
    .select("nome,zernio_profile_id,zernio_ads_account_id,meta_ad_account_id")
    .eq("id", userId)
    .single();
  if (error || !data) throw new Error("Não foi possível consultar sua conta.");
  const listed = z
    .object({ profiles: z.array(profileSchema) })
    .parse(await zernioRequest(`/profiles?externalId=${encodeURIComponent(userId)}`, key));
  let profile = listed.profiles.find(
    (p) => p.externalId === userId && (!data.zernio_profile_id || p._id === data.zernio_profile_id),
  );
  if (!profile && create && !data.zernio_profile_id)
    profile = z
      .object({ profile: profileSchema })
      .parse(
        await zernioRequest("/profiles", key, {
          method: "POST",
          headers: { "Idempotency-Key": `central-profile-${userId}` },
          body: JSON.stringify({
            name: `Central ${userId}`,
            externalId: userId,
            description: data.nome,
          }),
        }),
      ).profile;
  if (!profile) throw new Error("Conecte sua conta novamente para verificar o perfil de anúncios.");
  if (!data.zernio_profile_id) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const saved = await supabaseAdmin
      .from("profiles")
      .update({ zernio_profile_id: profile._id })
      .eq("id", userId);
    if (saved.error) throw new Error("Não foi possível guardar sua conexão.");
  }
  return { ...data, zernio_profile_id: profile._id };
}
export async function ownedAdAccounts(profileId: string, key: string) {
  const listed = z
    .object({
      accounts: z.array(
        z.object({ _id: z.string(), platform: z.string(), username: z.string().nullish() }),
      ),
    })
    .parse(
      await zernioRequest(
        `/accounts?${new URLSearchParams({ profileId, status: "connected" })}`,
        key,
      ),
    );
  // Dedicated ads connections are metaads, not facebook posting accounts.
  const ads = listed.accounts.filter((a) => a.platform === "metaads");
  return ads.length ? ads : listed.accounts.filter((a) => a.platform === "facebook");
}
export async function listMetaAccounts(accountId: string, key: string) {
  const item = z.object({
    id: z.union([z.string(), z.number()]).optional(),
    _id: z.string().optional(),
    adAccountId: z.union([z.string(), z.number()]).optional(),
    accountId: z.union([z.string(), z.number()]).optional(),
    name: z.string().optional(),
    accountName: z.string().optional(),
    selectable: z.boolean().optional(),
  });
  const body = z
    .union([
      z.array(item),
      z.object({ accounts: z.array(item) }),
      z.object({ adAccounts: z.array(item) }),
      z.object({ data: z.array(item) }),
    ])
    .parse(await zernioRequest(`/ads/accounts?accountId=${encodeURIComponent(accountId)}`, key));
  const rows = Array.isArray(body)
    ? body
    : "accounts" in body
      ? body.accounts
      : "adAccounts" in body
        ? body.adAccounts
        : body.data;
  return rows
    .filter((a) => a.selectable !== false)
    .map((a) => ({
      id: String(a.adAccountId ?? a.id ?? a.accountId ?? a._id ?? ""),
      name: a.name ?? a.accountName ?? "Conta de anúncios",
    }))
    .filter((a) => a.id);
}
