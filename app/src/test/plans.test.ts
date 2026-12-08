import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PLAN_CATALOG, planPrice } from "@/lib/plans";
describe("Plan pricing", () => {
  for (const [index, name, monthly, semiMonthly, semiTotal, annualMonthly, annualTotal] of [
    [0, "Básico", 79, 71, 426, 63, 756],
    [1, "Pro", 147, 132, 792, 118, 1416],
    [2, "Max", 247, 222, 1332, 198, 2376],
    [3, "Studio", 297, 267, 1602, 238, 2856],
  ] as const) {
    it(`${name} has the owner's monthly, six-month and annual prices`, () => {
      const plan = PLAN_CATALOG[index];
      expect(plan.name).toBe(name);
      expect(planPrice(plan.price, "Mensal", plan.name).price).toBe(monthly);
      expect(planPrice(plan.price, "Semestral", plan.name)).toEqual({ price: semiMonthly, total: semiTotal, months: 6 });
      expect(planPrice(plan.price, "Anual", plan.name)).toEqual({ price: annualMonthly, total: annualTotal, months: 12 });
    });
  }
  it("changes only the new subscription trial default to three days", () => {
    const sql = readFileSync("supabase/migrations/0017_three_day_trial_default.sql", "utf8");
    expect(sql).toContain("ALTER COLUMN trial_ends_at SET DEFAULT (now() + interval '3 days')");
    expect(sql).not.toMatch(/\bUPDATE\b/i);
  });
});