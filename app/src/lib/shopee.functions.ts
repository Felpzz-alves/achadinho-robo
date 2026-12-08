import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { affiliateSubId } from "./logic";

const credentialsSchema = z.object({ appId: z.string().trim().regex(/^\d{1,100}$/, "Informe um AppId válido."), secret: z.string().trim().min(8, "Informe o Secret da Shopee.").max(500) }).strict();

export const shopeeCredentialStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("shopee_credentials").select("user_id").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Não foi possível consultar a conexão Shopee.");
    return { connected: !!data };
  });

export const shopeeCredentialQuery = (userId: string) => queryOptions({
  queryKey: ["shopee-credential-status", userId],
  queryFn: () => shopeeCredentialStatus(),
});

export const saveShopeeCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) => credentialsSchema.parse(v))
  .handler(async ({ data, context }) => {
    const secret = process.env["USER_CREDENTIAL_ENCRYPTION_SECRET"];
    if (!secret) throw new Error("Armazenamento seguro indisponível.");
    const { encryptUserCredential } = await import("./credentials.server");
    const ciphertext = await encryptUserCredential(JSON.stringify(data), secret);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("shopee_credentials").upsert({ user_id: context.userId, ciphertext, updated_at: new Date().toISOString() });
    if (error) throw new Error("Não foi possível guardar a conexão Shopee.");
    return { connected: true };
  });

export const deleteShopeeCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("shopee_credentials").delete().eq("user_id", context.userId);
    if (error) throw new Error("Não foi possível desconectar Shopee.");
    return { connected: false };
  });

export const generateAffiliateLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) => z.object({ productId: z.string().uuid() }).strict().parse(v))
  .handler(async ({ data, context }) => {
    const { data: access, error: accessError } = await context.supabase.rpc("has_active_access", { _user: context.userId });
    if (accessError || !access) throw new Error("Seu acesso está pendente. Escolha um plano para continuar.");
    const { data: product, error: productError } = await context.supabase.from("produtos").select("id,nome,link,sub_id").eq("id", data.productId).eq("user_id", context.userId).single();
    if (productError || !product) throw new Error("Produto não encontrado.");
    if (!z.string().url().safeParse(product.link).success || !/^https?:\/\//i.test(product.link)) throw new Error("Informe um link válido do produto Shopee.");
    const secret = process.env["USER_CREDENTIAL_ENCRYPTION_SECRET"];
    if (!secret) throw new Error("Armazenamento seguro indisponível.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error: savedError } = await supabaseAdmin.from("shopee_credentials").select("ciphertext").eq("user_id", context.userId).maybeSingle();
    if (savedError) throw new Error("Não foi possível consultar a conexão Shopee.");
    if (!saved) throw new Error("Conecte a API de afiliado da Shopee em Conectar contas.");
    const { decryptUserCredential } = await import("./credentials.server");
    let credentials: z.infer<typeof credentialsSchema>;
    try {
      credentials = credentialsSchema.parse(JSON.parse(await decryptUserCredential(saved.ciphertext, secret)));
    } catch {
      throw new Error("Salve novamente suas credenciais Shopee em Conectar contas.");
    }
    const subId = product.sub_id.trim() ? product.sub_id : affiliateSubId(product.nome);
    const { generateShopeeShortLink } = await import("./shopee.server");
    const link = await generateShopeeShortLink(credentials, product.link, subId);
    // Reject concurrent edits rather than attaching a link for an outdated Sub ID or origin URL.
    const { data: updated, error } = await context.supabase.from("produtos").update({ sub_id: subId, link_afiliado: link }).eq("id", product.id).eq("user_id", context.userId).eq("sub_id", product.sub_id).eq("link", product.link).select("id").maybeSingle();
    if (error) throw new Error("Não foi possível salvar o link de afiliado.");
    if (!updated) throw new Error("O produto foi alterado. Atualize e gere o link novamente.");
    return { subId, linkAfiliado: link };
  });

export const saveShopeeProductLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) => z.object({ productId: z.string().uuid(), link: z.string().trim().max(2048) }).strict().parse(v))
  .handler(async ({ data, context }) => {
    const { isShopeeProductUrl } = await import("./shopee.server");
    if (!isShopeeProductUrl(data.link)) throw new Error("Use um link https de shopee.com.br, s.shopee.com.br ou shope.ee.");
    const link = data.link.trim();
    const { data: updated, error } = await context.supabase.from("produtos").update({ link }).eq("id", data.productId).eq("user_id", context.userId).select("id").maybeSingle();
    if (error) throw new Error("Não foi possível salvar o link do produto.");
    if (!updated) throw new Error("Produto não encontrado.");
    return { link };
  });

export const ensureShopeeSubIds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) => z.object({ productIds: z.array(z.string().uuid()).min(1).max(100) }).strict().parse(v))
  .handler(async ({ data, context }) => {
    const subIds: Record<string, string> = {};
    for (const productId of [...new Set(data.productIds)]) {
      const { data: subId, error } = await context.supabase.rpc("ensure_product_sub_id", { _product_id: productId });
      if (error || !subId) throw new Error("Não foi possível gerar um Sub ID único. Tente novamente.");
      subIds[productId] = subId;
    }
    return { subIds };
  });

export const suggestShopeeProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v) => z.object({ productId: z.string().uuid() }).strict().parse(v))
  .handler(async ({ data, context }) => {
    const { data: access, error: accessError } = await context.supabase.rpc("has_active_access", { _user: context.userId });
    if (accessError || !access) throw new Error("Seu acesso está pendente. Escolha um plano para continuar.");
    const { data: product, error: productError } = await context.supabase.from("produtos").select("id,nome").eq("id", data.productId).eq("user_id", context.userId).single();
    if (productError || !product) throw new Error("Produto não encontrado.");
    const secret = process.env["USER_CREDENTIAL_ENCRYPTION_SECRET"];
    if (!secret) throw new Error("Armazenamento seguro indisponível.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error: savedError } = await supabaseAdmin.from("shopee_credentials").select("ciphertext").eq("user_id", context.userId).maybeSingle();
    if (savedError) throw new Error("Não foi possível consultar a conexão Shopee.");
    if (!saved) throw new Error("Conecte a API de afiliado da Shopee em Conectar contas.");
    const { decryptUserCredential } = await import("./credentials.server");
    let credentials: z.infer<typeof credentialsSchema>;
    try {
      credentials = credentialsSchema.parse(JSON.parse(await decryptUserCredential(saved.ciphertext, secret)));
    } catch {
      throw new Error("Salve novamente suas credenciais Shopee em Conectar contas.");
    }
    const { shopeeProductOffers } = await import("./shopee.server");
    const offers = await shopeeProductOffers(credentials, product.nome.trim());
    return { offers };
  });