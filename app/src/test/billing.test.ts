import { describe, it, expect } from "vitest";
import { checkoutUrl, parseCheckoutLinks, subscriptionUnlocked } from "@/lib/billing-rules";

describe("acesso pelos planos pagos", () => {
  const now = new Date("2026-11-22T12:00:00Z");
  const base = { status: "canceled", trial_ends_at: "2026-11-01T12:00:00Z", sem_limite: false, billing_source: "kiwify", current_period_end: "2026-11-23T12:00:00Z" };
  it("cancelado ou atrasado só até o fim do período pago", () => {
    for (const billing_source of ["kiwify", "mercadopago"])
      for (const status of ["canceled", "past_due", "active"]) {
        expect(subscriptionUnlocked({ ...base, billing_source, status }, now)).toBe(true);
        expect(subscriptionUnlocked({ ...base, billing_source, status, current_period_end: "2026-11-21T12:00:00Z" }, now)).toBe(false);
      }
  });
  it("nunca bloqueia sem_limite e mantém contas ativas liberadas à mão", () => {
    expect(subscriptionUnlocked({ ...base, sem_limite: true, current_period_end: null }, now)).toBe(true);
    expect(subscriptionUnlocked({ ...base, status: "active", billing_source: "", current_period_end: null }, now)).toBe(true);
  });
  it("o teste acaba no terceiro dia", () => {
    const trial = { ...base, status: "trial", trial_ends_at: "2026-11-25T12:00:00Z" };
    expect(subscriptionUnlocked(trial, now)).toBe(true);
    expect(subscriptionUnlocked(trial, new Date("2026-11-25T12:00:00Z"))).toBe(false);
  });
});

describe("links de compra da Kiwify", () => {
  it("lê só planos, períodos e endereços https válidos", () => {
    expect(parseCheckoutLinks("Pro|Mensal=https://pay.kiwify.com.br/abc, Basico|Anual=https://pay.kiwify.com.br/x, Pro|Diario=https://a.b, Max|Mensal=javascript:alert(1)"))
      .toEqual({ "Pro|Mensal": "https://pay.kiwify.com.br/abc", "Básico|Anual": "https://pay.kiwify.com.br/x" });
  });
  it("preenche o e-mail da conta no checkout", () => {
    expect(checkoutUrl("https://pay.kiwify.com.br/abc", "a@b.com")).toBe("https://pay.kiwify.com.br/abc?email=a%40b.com");
  });
});
