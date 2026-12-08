import { z } from "zod";

export async function shopeeAuthorization(appId: string, secret: string, payload: string, timestamp: number) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${appId}${timestamp}${payload}${secret}`));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${hex}`;
}

export function shortLinkPayload(originUrl: string, subId: string) {
  return JSON.stringify({
    query: `mutation { generateShortLink(input: {originUrl: ${JSON.stringify(originUrl)}, subIds: [${JSON.stringify(subId)}]}) { shortLink } }`,
  });
}

export async function generateShopeeShortLink(credentials: { appId: string; secret: string }, originUrl: string, subId: string) {
  // Serialize once: the signed payload must be byte-for-byte identical to the transmitted body.
  const payload = shortLinkPayload(originUrl, subId);
  try {
    const response = await fetch("https://open-api.affiliate.shopee.com.br/graphql", {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", Authorization: await shopeeAuthorization(credentials.appId, credentials.secret, payload, Math.floor(Date.now() / 1000)) },
      body: payload,
    });
    if (!response.ok) throw new Error("Shopee indisponível");
    const result = z.object({
      data: z.object({ generateShortLink: z.object({ shortLink: z.string().url().refine((url) => url.startsWith("https://")) }) }).nullish(),
      errors: z.array(z.unknown()).optional(),
    }).parse(await response.json());
    if (result.errors?.length || !result.data) throw new Error("Shopee recusou o link");
    return result.data.generateShortLink.shortLink;
  } catch {
    // Provider responses may contain credentials or request data; never return or log them.
    throw new Error("Não foi possível gerar o link na Shopee. Confira o link do produto e sua conexão com a API de afiliado e tente novamente.");
  }
}

export function isShopeeProductUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && ["shopee.com.br", "s.shopee.com.br", "shope.ee"].includes(url.hostname.toLowerCase()) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function productOfferPayload(keyword: string) {
  return JSON.stringify({
    query: `query { productOfferV2(keyword: ${JSON.stringify(keyword)}, sortType: 5, page: 1, limit: 3) { nodes { productName imageUrl priceMin commissionRate productLink offerLink sales ratingStar } } }`,
  });
}

export function commissionPercent(value: number) {
  return value >= 0 && value <= 1 ? value * 100 : value;
}

const offerNumber = z.union([z.string(), z.number()]).transform(Number).pipe(z.number().finite().min(0)).catch(0);
const offerSchema = z.object({
  productName: z.string().catch("Produto Shopee"),
  imageUrl: z.string().catch(""),
  priceMin: offerNumber,
  commissionRate: offerNumber,
  productLink: z.string().catch(""),
  offerLink: z.string().catch("").optional(),
  sales: offerNumber,
  ratingStar: offerNumber,
});

export type ShopeeOffer = {
  name: string;
  imageUrl: string;
  price: number;
  commission: number;
  sales: number;
  rating: number;
  productLink: string;
};

export async function shopeeProductOffers(credentials: { appId: string; secret: string }, keyword: string): Promise<ShopeeOffer[]> {
  const payload = productOfferPayload(keyword);
  try {
    const response = await fetch("https://open-api.affiliate.shopee.com.br/graphql", {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", Authorization: await shopeeAuthorization(credentials.appId, credentials.secret, payload, Math.floor(Date.now() / 1000)) },
      body: payload,
    });
    if (!response.ok) throw new Error("Shopee indisponível");
    const result = z.object({
      data: z.object({ productOfferV2: z.object({ nodes: z.array(offerSchema).nullish() }).nullish() }).nullish(),
      errors: z.array(z.unknown()).optional(),
    }).parse(await response.json());
    if (result.errors?.length || !result.data) throw new Error("Shopee recusou a consulta");
    return (result.data.productOfferV2?.nodes ?? []).filter((offer) => isShopeeProductUrl(offer.productLink)).slice(0, 3).map((offer) => {
      let imageUrl = "";
      try {
        const url = new URL(offer.imageUrl);
        if (url.protocol === "https:") imageUrl = url.toString();
      } catch { /* Product data remains usable without its image. */ }
      return {
        name: offer.productName,
        imageUrl,
        price: offer.priceMin,
        commission: commissionPercent(offer.commissionRate),
        sales: offer.sales,
        rating: offer.ratingStar,
        productLink: offer.productLink.trim(),
      };
    });
  } catch {
    throw new Error("Não foi possível buscar sugestões na Shopee. Tente novamente ou continue com o link manual.");
  }
}