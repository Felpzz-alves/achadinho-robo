import { describe, it, expect } from "vitest";
import { blankProduct } from "@/lib/product-fields";
import { pendingApproval, productInTab, rawDeletionEligible, productDisplayName, priceDigits, priceDisplay } from "@/lib/product-workflow";
import type { Job } from "@/lib/v2-types";
const p = { ...blankProduct("achadinho.mp4"), id: "product", rawPath: "owner/raw.mp4" };
describe("product workflow quick checks", () => {
  it("moves final previews to Pendentes and out of Edição", () => {
    const final = { ...p, finalPath: "owner/final.mp4", pipeline: "Prévia final" };
    expect(pendingApproval(final, [])).toBe(true);
    expect(productInTab(final, "Pendentes", [])).toBe(true);
    expect(productInTab(final, "Edição", [])).toBe(false);
    expect(productInTab({ ...final, etapa: "Aprovado" }, "Pendentes", [])).toBe(false);
  });
  it("blocks raw deletion during processing and after approval", () => {
    const jobs: Job[] = [{ id: "job", product_id: p.id, status: "processing", error_message: "", destination: "post", created_at: "2026-11-22" }];
    expect(rawDeletionEligible(p, [])).toBe(true);
    expect(rawDeletionEligible(p, jobs)).toBe(false);
    expect(rawDeletionEligible({ ...p, etapa: "Aprovado" }, [])).toBe(false);
  });
  it("formats digits as BRL and leaves zero empty", () => {
    expect(priceDisplay(0)).toBe("");
    expect(priceDigits("123456")).toBe(1234.56);
    expect(priceDisplay(priceDigits("123456"))).toBe("1.234,56");
    expect(priceDigits("")).toBe(0);
    expect(productDisplayName("very-long-video.MP4")).toBe("very-long-video");
  });
});