import { describe, expect, it } from "vitest";
import {
  DEFAULT_VOICE_ID,
  hasActiveEditingJobs,
  scheduledLabel,
  workerNotice,
  chooseInstagramAccount,
} from "@/lib/worker-logic";
import { approvalQueue } from "@/lib/logic";
describe("worker integration", () => {
  it("uses Ana Alice as the default voice", () =>
    expect(DEFAULT_VOICE_ID).toBe("ORgG8rwdAiMYRug8RJwR"));
  it("refreshes queued and processing jobs but stops for done and failed", () => {
    expect(hasActiveEditingJobs([{ status: "queued" }])).toBe(true);
    expect(hasActiveEditingJobs([{ status: "processing" }])).toBe(true);
    expect(hasActiveEditingJobs([{ status: "done" }, { status: "failed" }])).toBe(false);
  });
  it("shows today's São Paulo schedule as hoje 18h", () =>
    expect(scheduledLabel("2026-11-21 18:00", "2026-11-21")).toBe("Agendado para hoje 18h"));
  it("preserves custom minutes and rejects malformed schedules", () => {
    expect(scheduledLabel("2026-11-22 18:30", "2026-11-21")).toBe("Agendado para 22/11/2026 18h30");
    expect(scheduledLabel("2026-11-21 25:00", "2026-11-21")).toBe("");
  });
  it("preview guidance is informational and only Erro is an error", () => {
    expect(workerNotice("Prévia sem voz", "Grave a narração")?.error).toBe(false);
    expect(workerNotice("Erro", "Falha na edição")?.error).toBe(true);
  });
  it("shows scheduled videos but removes worker-posted products from the posting queue", () => {
    expect(
      approvalQueue([
        { id: "scheduled", etapa: "Editado", pipeline: "Agendado" },
        { id: "posted", etapa: "Aprovado", pipeline: "Postado" },
      ]).map((p) => p.id),
    ).toEqual(["scheduled"]);
  });
  it("callback account IDs must belong to the user's profile list", () => {
    const accounts = [{ _id: "mine", platform: "instagram", username: "loja" }];
    expect(chooseInstagramAccount(accounts, "other-user", "mine")).toBeNull();
    expect(chooseInstagramAccount(accounts, "mine", "")?._id).toBe("mine");
  });
});
