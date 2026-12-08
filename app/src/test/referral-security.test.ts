import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const sql = readFileSync("supabase/migrations/0020_studio_fair_use_and_referrals.sql", "utf8");
describe("Referral database security", () => {
  it("locks attribution and codes against client insertion and later changes", () => {
    expect(sql).toContain("current_user IN ('authenticated','anon')");
    expect(sql).toContain("NEW.indicado_por:=NULL");
    expect(sql).toContain("NEW.indicado_por IS DISTINCT FROM OLD.indicado_por");
    expect(sql).toContain("NEW.codigo_indicacao IS DISTINCT FROM OLD.codigo_indicacao");
    expect(sql).toContain("BEFORE INSERT OR UPDATE ON public.profiles");
    expect(sql).toContain("codigo_indicacao=upper(trim(coalesce(NEW.raw_user_meta_data->>'referral_code',''))) AND id<>NEW.id");
  });
  it("restricts the minimal referral projection to the caller and denies anonymous execution", () => {
    const dashboard = sql.split("CREATE FUNCTION public.referral_dashboard()")[1]?.split("CREATE OR REPLACE FUNCTION public.validate_video_upload()")[0] ?? "";
    expect(dashboard).toContain("WHERE r.indicado_por=auth.uid()");
    expect(dashboard).toContain("WHERE p.id=auth.uid()");
    expect(dashboard).toContain("' ***'");
    expect(dashboard).not.toContain("r.email");
    expect(dashboard).not.toContain("'id',r.id");
    expect(dashboard).toContain("REVOKE ALL ON FUNCTION public.referral_dashboard() FROM PUBLIC,anon");
  });
  it("enforces Studio fair use in the locked database upload trigger", () => {
    expect(sql).toContain("FOR UPDATE");
    expect(sql).toContain("sub.plan='Studio' AND sub.videos_used_this_week>=300");
    expect(sql).toContain("Limite de uso justo atingido (300 vídeos/semana)");
  });
});