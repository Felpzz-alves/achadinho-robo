// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planAccess } from "@/lib/logic";

const migration = readFileSync(new URL("../../supabase/migrations/0022_generated_narration_audio_library.sql", import.meta.url), "utf8");
describe("generated narration library protection", () => {
  it("archives only changed ElevenLabs audio and deduplicates paths", () => {
    expect(migration).toContain("NEW.voice_mode='elevenlabs' AND NEW.audio_path<>'' AND NEW.audio_path IS DISTINCT FROM OLD.audio_path");
    expect(migration).toContain("pg_advisory_xact_lock(hashtextextended(NEW.audio_path,0))");
    expect(migration).toContain("WHERE NOT EXISTS(SELECT 1 FROM public.audio_library WHERE audio_path=NEW.audio_path)");
  });
  it("enforces plan access and approved owner/consent checks on direct product updates", () => {
    expect(migration).toContain("CREATE TRIGGER library_audio_reuse_guard BEFORE INSERT OR UPDATE OF audio_path,voice_mode");
    expect(migration).toContain("IF NOT public.has_audio_library_access(NEW.user_id) THEN RAISE EXCEPTION");
    expect(migration).toContain("a.approved AND (a.user_id=NEW.user_id OR EXISTS");
    expect(migration).toContain("s.plan IN ('Pro','Max','Studio') OR s.sem_limite");
  });
  it("allows active unlimited Básico accounts, but blocks ordinary Básico and expired access", () => {
    const sub = { user_id: "test", plan: "Básico" as const, status: "active", trial_ends_at: "2000-01-01", videos_used_this_month: 0, usage_month: "", videos_used_this_week: 0, usage_week: "", sem_limite: false };
    expect(planAccess(sub).audio).toBe(false);
    expect(planAccess({ ...sub, sem_limite: true }).audio).toBe(true);
    // contas internas sem limite continuam liberadas em qualquer status (mesma regra de logic.test.ts)
    expect(planAccess({ ...sub, sem_limite: true, status: "canceled" }).audio).toBe(true);
    expect(planAccess({ ...sub, plan: "Pro", status: "canceled" }).audio).toBe(false);
  });
});