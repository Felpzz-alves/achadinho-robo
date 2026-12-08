import { describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { affiliateSubId, campaignAffiliateLink, onboardingSteps } from "@/lib/logic";
import { commissionPercent, generateShopeeShortLink, isShopeeProductUrl, productOfferPayload, shopeeAuthorization, shortLinkPayload } from "@/lib/shopee.server";

describe("Guided onboarding", () => {
  const empty = { profile: {}, settings: { horarios: [] }, products: [], campaigns: [] };
  it("requires all six independent steps", () => {
    expect(onboardingSteps(empty, false).map((step) => step.done)).toEqual([false, false, false, false, false, false]);
    expect(onboardingSteps({ profile: { zernioAccountId: "instagram", metaAdAccountId: "meta" }, settings: { horarios: ["12:00"] }, products: [{}], campaigns: [{}] }, true).filter((step) => step.done)).toHaveLength(6);
  });
  it.each([
    [0, { ...empty, profile: { zernioAccountId: "instagram" } }, false],
    [1, { ...empty, profile: { metaAdAccountId: "meta" } }, false],
    [2, empty, true],
    [3, { ...empty, settings: { horarios: ["12:00"] } }, false],
    [4, { ...empty, products: [{}] }, false],
    [5, { ...empty, campaigns: [{}] }, false],
  ] as const)("step %i becomes complete only with its required data", (index, state, connected) => {
    const steps = onboardingSteps(state, connected);
    expect(steps[index]?.done).toBe(true);
    expect(steps.filter((step) => step.done)).toHaveLength(1);
  });
});

describe("Shopee affiliate links", () => {
  it("generates a lowercase, accent-free, space-free Sub ID of at most 20 characters", () => {
    expect(affiliateSubId("Óculos de Sol Elegância Premium")).toBe("oculosdesolelegancia");
    expect(affiliateSubId("Tênis Azul")).toBe("tenisazul");
  });
  it("prefills a campaign with the affiliate link, falling back to the original", () => {
    expect(campaignAffiliateLink({ link: "https://shopee.com.br/product", linkAfiliado: "https://s.shopee.com.br/short" })).toBe("https://s.shopee.com.br/short");
    expect(campaignAffiliateLink({ link: "https://shopee.com.br/product", linkAfiliado: "" })).toBe("https://shopee.com.br/product");
  });
  it("signs exactly AppId + timestamp + payload + Secret", async () => {
    const payload = shortLinkPayload("https://shopee.com.br/product", "tenisazul");
    expect(JSON.parse(payload)).toEqual({ query: 'mutation { generateShortLink(input: {originUrl: "https://shopee.com.br/product", subIds: ["tenisazul"]}) { shortLink } }' });
    const signature = createHash("sha256").update(`1231700000000${payload}test-secret`).digest("hex");
    expect(await shopeeAuthorization("123", "test-secret", payload, 1700000000)).toBe(`SHA256 Credential=123, Timestamp=1700000000, Signature=${signature}`);
  });
  it("sends the requested URL and Sub ID and reads back the real provider link", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { generateShortLink: { shortLink: "https://s.shopee.com.br/short" } } })));
    vi.stubGlobal("fetch", fetchMock);
    try {
      expect(await generateShopeeShortLink({ appId: "123", secret: "test-secret" }, "https://shopee.com.br/product", "tenisazul")).toBe("https://s.shopee.com.br/short");
      const call = fetchMock.mock.calls[0];
      expect(call?.[0]).toBe("https://open-api.affiliate.shopee.com.br/graphql");
      expect(call?.[1]?.body).toBe(shortLinkPayload("https://shopee.com.br/product", "tenisazul"));
    } finally { vi.unstubAllGlobals(); }
  });
  it("returns a safe Portuguese notice rather than raw Shopee errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ errors: [{ message: "private provider details" }] }))));
    try {
      await expect(generateShopeeShortLink({ appId: "123", secret: "test-secret" }, "https://shopee.com.br/product", "tenisazul")).rejects.toThrow("Não foi possível gerar o link na Shopee.");
    } finally { vi.unstubAllGlobals(); }
  });
  it("accepts only HTTPS product links on the three approved Shopee domains", () => {
    expect(isShopeeProductUrl("https://shopee.com.br/product/1")).toBe(true);
    expect(isShopeeProductUrl("https://s.shopee.com.br/abc")).toBe(true);
    expect(isShopeeProductUrl("https://shope.ee/abc")).toBe(true);
    expect(isShopeeProductUrl("http://shopee.com.br/product/1")).toBe(false);
    expect(isShopeeProductUrl("https://shopee.com.br.evil.example/product/1")).toBe(false);
  });
  it("requests three offers sorted by highest commission and normalizes fractional rates", () => {
    const payload = JSON.parse(productOfferPayload("Tênis Azul")) as { query: string };
    expect(payload.query).toContain('productOfferV2(keyword: "Tênis Azul", sortType: 5, page: 1, limit: 3)');
    expect(payload.query).toContain("productName imageUrl priceMin commissionRate productLink offerLink sales ratingStar");
    expect(commissionPercent(0.12)).toBeCloseTo(12);
    expect(commissionPercent(12)).toBe(12);
  });
});