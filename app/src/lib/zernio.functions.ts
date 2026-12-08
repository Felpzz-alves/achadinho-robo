import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chooseInstagramAccount } from "./worker-logic";

export const connectInstagram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const key = process.env["ZERNIO_API_KEY"];
    if (!key) throw new Error("Conexão Zernio indisponível.");
    const { data: own, error } = await context.supabase
      .from("profiles")
      .select("nome,zernio_profile_id")
      .eq("id", context.userId)
      .single();
    if (error || !own) throw new Error("Não foi possível consultar seu perfil.");
    const { zernioRequest, profileSchema } = await import("./zernio.server");
    let profileId = own.zernio_profile_id;
    if (!profileId) {
      const listed = z
        .object({ profiles: z.array(profileSchema) })
        .parse(
          await zernioRequest(`/profiles?externalId=${encodeURIComponent(context.userId)}`, key),
        );
      const existing = listed.profiles.find((profile) => profile.externalId === context.userId);
      profileId = existing?._id ?? "";
      if (!profileId) {
        const created = z
          .object({ profile: profileSchema })
          .parse(
            await zernioRequest("/profiles", key, {
              method: "POST",
              headers: { "Idempotency-Key": `central-profile-${context.userId}` },
              body: JSON.stringify({
                name: `Central ${context.userId}`,
                externalId: context.userId,
                description: own.nome || "Central de Achadinhos",
              }),
            }),
          );
        profileId = created.profile._id;
      }
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const saved = await supabaseAdmin
        .from("profiles")
        .update({ zernio_profile_id: profileId })
        .eq("id", context.userId);
      if (saved.error) throw new Error("Não foi possível guardar sua conexão.");
    }
    // Never accept a browser-provided profile ID or callback origin.
    const origin = new URL(getRequest().url).origin;
    const query = new URLSearchParams({ profileId, redirect_url: `${origin}/conectar-contas` });
    const result = z
      .object({ authUrl: z.string().url() })
      .parse(await zernioRequest(`/connect/instagram?${query}`, key));
    if (new URL(result.authUrl).protocol !== "https:")
      throw new Error("Zernio retornou um endereço inválido.");
    return { authUrl: result.authUrl };
  });

export const instagramStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ accountId: z.string().max(200).default("") }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: own, error } = await context.supabase
      .from("profiles")
      .select("zernio_profile_id,zernio_account_id,zernio_username")
      .eq("id", context.userId)
      .single();
    if (error || !own) throw new Error("Não foi possível consultar seu Instagram.");
    if (!own.zernio_profile_id)
      return { connected: false, username: "", accounts: [] as { id: string; username: string }[] };
    // Do not reconnect a locally disconnected account just because it still exists in Zernio.
    const key = process.env["ZERNIO_API_KEY"];
    if (!key) throw new Error("Conexão Zernio indisponível.");
    const { zernioRequest, accountsSchema } = await import("./zernio.server");
    const query = new URLSearchParams({
      profileId: own.zernio_profile_id,
      platform: "instagram",
      status: "connected",
    });
    const listed = accountsSchema.parse(await zernioRequest(`/accounts?${query}`, key));
    const account =
      data.accountId || own.zernio_account_id
        ? chooseInstagramAccount(listed.accounts, data.accountId, own.zernio_account_id)
        : null;
    if (data.accountId && !account)
      throw new Error("Este Instagram não pertence à sua conexão ou precisa ser reconectado.");
    if (account) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const saved = await supabaseAdmin
        .from("profiles")
        .update({ zernio_account_id: account._id, zernio_username: account.username })
        .eq("id", context.userId);
      if (saved.error) throw new Error("Não foi possível guardar o Instagram conectado.");
    }
    return {
      connected: !!account,
      username: account?.username ?? "",
      accounts: listed.accounts
        .filter((a) => a.platform === "instagram")
        .map((a) => ({ id: a._id, username: a.username })),
    };
  });

export const disconnectInstagram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ zernio_account_id: "", zernio_username: "" })
      .eq("id", context.userId);
    if (error) throw new Error("Não foi possível desconectar Instagram.");
    return { connected: false, username: "" };
  });
