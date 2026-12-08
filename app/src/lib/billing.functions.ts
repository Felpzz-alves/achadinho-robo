import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseCheckoutLinks } from "./billing-rules";

/** Links de compra da Kiwify (configurados no servidor) e onde o cliente gerencia a assinatura. */
export const getBilling = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async () => {
  const portal = (process.env["KIWIFY_PORTAL_URL"] ?? "").trim();
  return {
    links: parseCheckoutLinks(process.env["KIWIFY_LINKS"]),
    portal: /^https:\/\//.test(portal) ? portal : "https://dashboard.kiwify.com.br",
    support: (process.env["SUPORTE_WHATSAPP"] ?? "").trim(),
  };
});
