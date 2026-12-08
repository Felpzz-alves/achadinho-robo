// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { workerRequestSchema, executeWorkerOperation } from "@/lib/worker-api.server";
import { shopeeConversions } from "@/lib/shopee-conversions.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { campaignSubIdSchema } from "@/lib/campaign-analysis";
const id = "12345678-1234-1234-1234-123456789abc",
  user = "22345678-1234-1234-1234-123456789abc";
describe("robô de campanhas", () => {
  it("limita correções de Sub ID a 250 caracteres e remove espaços externos", () => {
    expect(campaignSubIdSchema.parse("  blusa  ")).toBe("blusa");
    expect(campaignSubIdSchema.safeParse("a".repeat(251)).success).toBe(false);
  });
  it("insert de campanhas valida proprietário, ID Meta, origem e whitelist", () => {
    const body = { op: "insert", table: "campanhas", values: { user_id: user, platform_campaign_id: "meta-1", status: "ativa", sub_id_origem: "auto" } };
    expect(workerRequestSchema.safeParse(body).success).toBe(true);
    for (const change of [{ user_id: "bad" }, { platform_campaign_id: " " }, { status: "pedido" }, { sub_id_origem: "bad" }, { texto: "not allowed" }]) {
      expect(workerRequestSchema.safeParse({ ...body, values: { ...body.values, ...change } }).success).toBe(false);
    }
  });
  it("recusa uma campanha Meta já registrada para o mesmo usuário com 409", async () => {
    const query = { select: vi.fn(), eq: vi.fn(), limit: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: { id }, error: null }) };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    const insert = vi.fn();
    const admin = { from: () => ({ ...query, insert }) } as unknown as SupabaseClient<Database>;
    await expect(executeWorkerOperation(workerRequestSchema.parse({ op: "insert", table: "campanhas", values: { user_id: user, platform_campaign_id: "meta-1" } }), admin)).rejects.toMatchObject({ status: 409 });
    expect(query.eq).toHaveBeenCalledWith("user_id", user);
    expect(query.eq).toHaveBeenCalledWith("platform_campaign_id", "meta-1");
    expect(insert).not.toHaveBeenCalled();
  });
  it("permite select/update das duas tabelas e campos Meta no perfil", () => {
    for (const table of ["campanhas", "campanha_metricas"]) {
      expect(
        workerRequestSchema.safeParse({ op: "select", table, filters: { user_id: `eq.${user}` } })
          .success,
      ).toBe(true);
      expect(
        workerRequestSchema.safeParse({
          op: "update",
          table,
          filters: { id: `eq.${id}` },
          values: { gasto: 5 },
        }).success,
      ).toBe(true);
    }
    expect(
      workerRequestSchema.safeParse({
        op: "select",
        table: "profiles",
        filters: {},
        columns: "zernio_ads_account_id,meta_ad_account_id",
      }).success,
    ).toBe(true);
  });
  it("upsert só aceita métricas e conflito campanha_id,data", () => {
    const body = {
      op: "upsert",
      table: "campanha_metricas",
      values: { campanha_id: id, user_id: user, data: "2026-11-21", gasto: 10 },
      on_conflict: "campanha_id,data",
    };
    expect(workerRequestSchema.safeParse(body).success).toBe(true);
    expect(workerRequestSchema.safeParse({ ...body, table: "profiles" }).success).toBe(false);
    expect(workerRequestSchema.safeParse({ ...body, on_conflict: "user_id" }).success).toBe(false);
  });
  it("upsert recusa métricas atribuídas a outro proprietário", async () => {
    const admin = {
      from: vi
        .fn()
        .mockReturnValue({
          select: vi
            .fn()
            .mockReturnValue({
              in: vi.fn().mockResolvedValue({ data: [{ id, user_id: "another" }], error: null }),
            }),
        }),
    } as unknown as SupabaseClient<Database>;
    await expect(
      executeWorkerOperation(
        workerRequestSchema.parse({
          op: "upsert",
          table: "campanha_metricas",
          values: { campanha_id: id, user_id: user, data: "2026-11-21" },
          on_conflict: "campanha_id,data",
        }),
        admin,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
  it("conversões usam somente CSV, agrupam pedidos únicos e filtram dia e usuário", async () => {
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      gte: vi.fn(),
      lt: vi.fn(),
      order: vi.fn(),
      range: vi.fn().mockResolvedValue({
        data: [
          {
            order_id: "o1",
            item_id: "i1",
            status: "Pendente",
            sub_id: "blusa",
            comissao_liquida: 5,
            valor_compra: 20,
          },
          {
            order_id: "o1",
            item_id: "i2",
            status: "Concluído",
            sub_id: "blusa",
            comissao_liquida: 3,
            valor_compra: 20,
          },
          {
            order_id: "o2",
            status: "Cancelado",
            sub_id: "blusa",
            comissao_liquida: 99,
            valor_compra: 99,
          },
        ],
        error: null,
      }),
    };
    for (const key of ["select", "eq", "gte", "lt", "order"] as const)
      query[key].mockReturnValue(query);
    const from = vi.fn().mockReturnValue(query);
    const admin = { from } as unknown as SupabaseClient<Database>;
    expect(await shopeeConversions(admin, user, "2026-11-21")).toEqual({
      rows: [{ sub_id: "blusa", comissao: 8, pedidos: 1 }],
    });
    expect(query.eq).toHaveBeenCalledWith("user_id", user);
    expect(from).toHaveBeenCalledExactlyOnceWith("shopee_vendas");
    expect(query.gte).toHaveBeenCalledWith("horario_pedido", "2026-11-21T00:00:00-03:00");
    expect(query.lt).toHaveBeenCalledWith("horario_pedido", "2026-11-22T03:00:00.000Z");
  });
});
