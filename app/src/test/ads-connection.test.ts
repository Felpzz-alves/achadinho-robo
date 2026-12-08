// @vitest-environment node
import { it, expect, vi, afterEach } from "vitest";
import { ownedAdAccounts, ownedAdsProfile, listMetaAccounts } from "@/lib/ads.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/zernio.server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/zernio.server")>()),
  zernioRequest: request,
}));
afterEach(() => vi.clearAllMocks());
it("lista conexão dedicada metaads, inclusive sem username, sem confundir com postagem", async () => {
  request.mockResolvedValue({
    accounts: [
      { _id: "posting", platform: "facebook", username: "Loja" },
      { _id: "ads", platform: "metaads", username: null },
    ],
  });
  expect(await ownedAdAccounts("profile", "test-key")).toEqual([
    { _id: "ads", platform: "metaads", username: null },
  ]);
  expect(request).toHaveBeenCalledWith("/accounts?profileId=profile&status=connected", "test-key");
});
it("não aceita um perfil Zernio de outro usuário", async () => {
  const admin = {
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: {
              nome: "Loja",
              zernio_profile_id: "p",
              zernio_ads_account_id: "",
              meta_ad_account_id: "",
            },
            error: null,
          }),
        }),
      }),
    }),
  } as unknown as SupabaseClient<Database>;
  request.mockResolvedValue({ profiles: [{ _id: "p", externalId: "another-user" }] });
  await expect(ownedAdsProfile(admin, "own-user", "test-key")).rejects.toThrow(
    "verificar o perfil",
  );
});
it("salva apenas opções de contas utilizáveis retornadas pelo Zernio", async () => {
  request.mockResolvedValue({
    accounts: [
      { id: "act_1", name: "Conta A", selectable: true },
      { id: "act_2", name: "Conta B", selectable: false },
    ],
  });
  expect(await listMetaAccounts("own-ads", "test-key")).toEqual([{ id: "act_1", name: "Conta A" }]);
});
