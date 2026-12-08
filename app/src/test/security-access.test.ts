// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  fileURLToPath(new URL("../../supabase/migrations/0006_restrict_shared_data_and_library_media.sql", import.meta.url)),
  "utf8",
).replace(/\s+/g, " ");

describe("shared data and media access rules", () => {
  it("grants active access only for active subscriptions or unexpired trials", () => {
    expect(migration).toContain("RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public");
    expect(migration).toContain("WHERE user_id = _user AND (status = 'active' OR (status = 'trial' AND trial_ends_at > now()))");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.has_active_access(uuid) FROM PUBLIC");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.has_active_access(uuid) FROM anon");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.has_active_access(uuid) TO authenticated, service_role");
  });

  it("requires admin or active access for every shared editorial table", () => {
    const policies = [
      ["settings read", "app_settings"],
      ["running read", "running_ads"],
      ["trending read", "trending_videos"],
      ["ranking read", "weekly_ranking"],
    ];
    for (const [policy, table] of policies) {
      expect(migration).toContain(
        `CREATE POLICY "${policy}" ON public.${table} FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_active_access(auth.uid()));`,
      );
    }
    expect(migration).not.toContain("USING (true)");
  });

  it("requires admin or approved consented audio with active Pro or Max access for library downloads", () => {
    expect(migration).toContain('CREATE POLICY "library media read" ON storage.objects FOR SELECT TO authenticated');
    expect(migration).toContain("bucket_id = 'affiliate-media' AND EXISTS");
    expect(migration).toContain("a.audio_path = objects.name");
    expect(migration).toContain("public.has_role(auth.uid(), 'admin') OR ( a.approved");
    expect(migration).toContain("p.id = a.user_id AND p.audio_consent");
    expect(migration).toContain("s.user_id = auth.uid() AND s.plan IN ('Pro', 'Max')");
    expect(migration).toContain("s.status = 'active' OR (s.status = 'trial' AND s.trial_ends_at > now())");
  });
});
