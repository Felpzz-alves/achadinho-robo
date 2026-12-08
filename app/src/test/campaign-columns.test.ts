// @vitest-environment node
import { it, expect } from "vitest";
import {
  campaignColumnsSchema,
  savedCampaignColumns,
  campaignMetricValues,
  campaignMetricTotals,
} from "@/lib/campaign-analysis";
import { workerRequestSchema } from "@/lib/worker-api.server";
const row = {
  gasto: 50,
  impressoes: 1000,
  alcance: 500,
  frequencia: 2,
  cliques: 80,
  cliques_link: 25,
  comissao: 100,
  pedidos: 4,
};
it("uses the exact default columns and preserves a saved choice, including an empty list", () => {
  expect(savedCampaignColumns(null)).toEqual([
    "gasto",
    "cliques_link",
    "comissao",
    "pedidos",
    "lucro",
    "roi",
  ]);
  expect(savedCampaignColumns(["alcance", "ctr", "cpc"])).toEqual(["alcance", "ctr", "cpc"]);
  expect(savedCampaignColumns([])).toEqual([]);
  expect(campaignColumnsSchema.safeParse(["gasto", "gasto"]).success).toBe(false);
  expect(campaignColumnsSchema.safeParse(["invalid"]).success).toBe(false);
});
it("CTR is link clicks divided by impressions, not all clicks", () => {
  expect(campaignMetricValues(row).ctr).toBe(0.025);
});
it("CPC is spend divided by link clicks", () => {
  expect(campaignMetricValues(row).cpc).toBe(2);
});
it("CPM is spend divided by impressions times 1000", () => {
  expect(campaignMetricValues(row).cpm).toBe(50);
});
it("zero denominators produce null for derived metrics and totals", () => {
  const zero = {
    gasto: 0,
    impressoes: 0,
    alcance: 0,
    frequencia: 0,
    cliques: 0,
    cliques_link: 0,
    comissao: 0,
    pedidos: 0,
  };
  expect(campaignMetricValues(zero)).toMatchObject({ ctr: null, cpc: null, cpm: null, roi: null });
  expect(campaignMetricTotals([])).toMatchObject({
    ctr: null,
    cpc: null,
    cpm: null,
    roi: null,
    frequencia: null,
    gasto: 0,
    pedidos: 0,
  });
});
it("totals recompute ratios from accumulated counts rather than summing daily ratios", () => {
  const totals = campaignMetricTotals([
    row,
    { ...row, gasto: 150, impressoes: 3000, alcance: 1000, frequencia: 3, cliques_link: 75 },
  ]);
  expect(totals).toMatchObject({
    gasto: 200,
    impressoes: 4000,
    alcance: 1500,
    cliques_link: 100,
    comissao: 200,
    pedidos: 8,
    ctr: 0.025,
    cpc: 2,
    cpm: 50,
  });
  expect(totals.frequencia).toBeCloseTo(4000 / 1500);
});
it("the robot can upsert reach and frequency without expanding its table whitelist", () => {
  const request = {
    op: "upsert",
    table: "campanha_metricas",
    values: {
      campanha_id: "12345678-1234-1234-1234-123456789abc",
      user_id: "22345678-1234-1234-1234-123456789abc",
      data: "2026-11-21",
      alcance: 500,
      frequencia: 2,
    },
    on_conflict: "campanha_id,data",
  };
  expect(workerRequestSchema.safeParse(request).success).toBe(true);
  expect(
    workerRequestSchema.safeParse({ ...request, values: { ...request.values, alcance: -1 } })
      .success,
  ).toBe(false);
});
