import { describe, expect, it } from "vitest";
import {
  assignSlots,
  brl,
  computeResult,
  hasDisguised,
  parseNum,
  PLAN_LIMITS,
  DEFAULT_CAMPAIGN_FORM,
  planAccess,
  spIsoWeek,
  validateMedia,
  approvalQueue,
  toggleHour,
  validTime,
  periodReport,
  editingDestination,
  finishedVideos,
  videoDownloadName,
  isEditingProduct,
  editingPreviewPaths,
  uploadAllowance,
  productGroup,
  hasEditingError,
  editingRetryJob,
  editingErrorMessage,
} from "@/lib/logic";
import type { Subscription, Job } from "@/lib/v2-types";

const H = ["12:00", "18:00", "21:00"];
describe("Editing errors", () => {
  const job = (status: string, created_at: string, product_id = "p"): Job => ({ id: created_at, product_id, status, created_at, error_message: "timeout", destination: "download" });
  it("includes pipeline Erro even without a failed job", () => {
    expect(hasEditingError({ id: "p", pipeline: "Erro" }, [])).toBe(true);
    expect(hasEditingError({ id: "p", pipeline: "Dublagem" }, [])).toBe(false);
  });
  it("uses only the latest job belonging to the product", () => {
    expect(hasEditingError({ id: "p" }, [job("completed", "2026-11-20"), job("failed", "2026-11-21")])).toBe(true);
    expect(hasEditingError({ id: "p" }, [job("queued", "2026-11-21"), job("failed", "2026-11-20"), job("failed", "2026-11-22", "other")])).toBe(false);
  });
  it("retry creates a new queued request and preserves destination", () => {
    expect(editingRetryJob("p", [job("failed", "2026-11-21")], "new-id")).toEqual({ id: "new-id", product_id: "p", status: "queued", destination: "download" });
  });
  it("turns technical errors into Portuguese without leaking provider details", () => {
    expect(editingErrorMessage("Request timed out https://private.test/token")).toBe("A edição foi interrompida por uma falha de conexão ou demorou demais. Tente novamente.");
    expect(editingErrorMessage("secret exception")).not.toContain("secret");
  });
});
describe("regras", () => {
  it("formata real brasileiro", () => expect(brl(1234.56).replace(/\s/g, " ")).toBe("R$ 1.234,56"));
  it("vídeo aprovado depois das 21h vai para 12h do dia seguinte", () => {
    expect(assignSlots([{ aprovadoEm: "2026-11-20 21:30" }], "2026-11-20 21:30", H)[0]?.slot).toBe(
      "2026-11-21 12:00",
    );
  });
  it("um vídeo por horário, em ordem", () => {
    const r = assignSlots([{}, {}, {}, {}], "2026-11-20 10:00", H).map((x) => x.slot);
    expect(r).toEqual([
      "2026-11-20 12:00",
      "2026-11-20 18:00",
      "2026-11-20 21:00",
      "2026-11-21 12:00",
    ]);
  });
  const sp = (d: string, v: number) => ({ id: d, data: d, subId: "x", valor: v });
  it("dia 2 com comissão < gasto = atenção", () => {
    expect(
      computeResult("x", [sp("2026-11-18", 30), sp("2026-11-19", 30)], [], "2026-11-20").status,
    ).toBe("atencao");
  });
  it("dia 3 com comissão < gasto = pausar; gasto de hoje não conta", () => {
    const r = computeResult(
      "x",
      [sp("2026-11-17", 30), sp("2026-11-18", 30), sp("2026-11-19", 30), sp("2026-11-20", 30)],
      [{ id: "c", data: "2026-11-19", subId: "X", comissao: 50 }],
      "2026-11-20",
    );
    expect(r.dias).toBe(3);
    expect(r.gasto).toBe(90);
    expect(r.status).toBe("pausar");
  });
  it("detecta palavras disfarçadas", () => {
    expect(hasDisguised("coment4 já")).toBe(true);
    expect(hasDisguised("Toque em Comprar agora")).toBe(false);
  });
  it("lê números brasileiros", () => {
    expect(parseNum("R$ 1.234,56")).toBe(1234.56);
    expect(parseNum("12.5")).toBe(12.5);
  });
});

describe("Editing-tab previews", () => {
  it("groups raw, nonapproved previews and final/approved products without duplication", () => {
    expect(productGroup({ etapa: "Bruto" })).toBe("Brutos");
    expect(productGroup({ etapa: "Bruto", previewPath: "u/preview.mp4" })).toBe("Prévias");
    expect(productGroup({ etapa: "Bruto", previewPath: "u/preview.mp4", finalPath: "u/final.mp4" })).toBe("Finalizados");
    expect(productGroup({ etapa: "Aprovado", previewPath: "u/preview.mp4" })).toBe("Finalizados");
  });
  it("blocks extra uploads at the Basic 10 and Pro 20 video quotas", () => {
    expect(uploadAllowance(3, { active: true, limit: 10, used: 9 })).toEqual({ accepted: 1, rejected: 2 });
    expect(uploadAllowance(4, { active: true, limit: 20, used: 18 })).toEqual({ accepted: 2, rejected: 2 });
    expect(uploadAllowance(3, { active: false, limit: 20, used: 0 })).toEqual({ accepted: 0, rejected: 3 });
    expect(uploadAllowance(30, { active: true, limit: Infinity, used: 100 })).toEqual({ accepted: 30, rejected: 0 });
  });
  it("includes queued editing and all three preview stages", () => {
    for (const pipeline of ["Na fila de edição", "Em edição", "Prévia sem voz", "Dublagem", "Prévia final"]) expect(isEditingProduct({ pipeline })).toBe(true);
    for (const pipeline of ["Bruto", "Aprovado", "Postado", "Erro", "Agendado", ""]) expect(isEditingProduct({ pipeline })).toBe(false);
  });
  const id = "12345678-1234-1234-1234-123456789abc";
  const folder = `abcdef12-1234-1234-1234-123456789abc/edits/${id}`;
  it("prefers final.mp4 over previa.mp4 and falls back to the preview", () => {
    expect(editingPreviewPaths({ id, finalPath: `${folder}/final.mp4`, previewPath: `${folder}/previa.mp4` })).toEqual([`${folder}/final.mp4`, `${folder}/previa.mp4`]);
    expect(editingPreviewPaths({ id, finalPath: "", previewPath: `${folder}/previa.mp4` })).toEqual([`${folder}/previa.mp4`]);
    expect(editingPreviewPaths({ id })).toEqual([]);
  });
  it("rejects previews outside the product's editing folder", () => {
    for (const path of [`${folder}/../final.mp4`, `${folder}/nested/final.mp4`, `${folder.replace(id, "87654321-1234-1234-1234-123456789abc")}/final.mp4`, "https://example.test/final.mp4"]) expect(editingPreviewPaths({ id, finalPath: path })).toEqual([]);
  });
});

describe("Version 2 rules", () => {
  const now = new Date("2026-11-21T12:00:00Z");
  const sub = (plan: Subscription["plan"], used = 0): Subscription => ({
    user_id: "u",
    plan,
    status: "trial",
    trial_ends_at: "2026-11-28T12:00:00Z",
    videos_used_this_month: used,
    usage_month: "2026-11",
    videos_used_this_week: used,
    usage_week: "2026-47",
    sem_limite: false,
  });
  it("Básico limits uploads at 10 videos per week", () => {
    expect(PLAN_LIMITS.Básico).toBe(10);
    expect(planAccess(sub("Básico", 9), now).canUpload).toBe(true);
    expect(planAccess(sub("Básico", 10), now).canUpload).toBe(false);
  });
  it("Pro limits uploads at 20 videos per week", () => {
    expect(PLAN_LIMITS.Pro).toBe(20);
    expect(planAccess(sub("Pro", 19), now).canUpload).toBe(true);
    expect(planAccess(sub("Pro", 20), now).canUpload).toBe(false);
  });
  it("Max limits uploads to 50 per week", () => {
    expect(planAccess(sub("Max", 49), now).canUpload).toBe(true);
    expect(planAccess(sub("Max", 50), now).canUpload).toBe(false);
    expect(planAccess(sub("Max", 50), new Date("2026-11-23T03:00:00Z")).canUpload).toBe(true);
  });
  it("Studio limits uploads to 100 videos per week", () => {
    expect(planAccess(sub("Studio", 99), now).canUpload).toBe(true);
    expect(planAccess(sub("Studio", 100), now).canUpload).toBe(false);
  });
  it("internal unlimited accounts stay unlocked regardless of billing status", () => {
    const unlimited = { ...sub("Básico", 500), sem_limite: true };
    expect(planAccess(unlimited, now).limit).toBe(Infinity);
    expect(planAccess(unlimited, now).canUpload).toBe(true);
    expect(planAccess({ ...unlimited, status: "canceled" }, now).canUpload).toBe(true);
  });
  it("Básico cannot use audio library", () =>
    expect(planAccess(sub("Básico"), now).audio).toBe(false));
  it("Pro, Max and Studio can use audio library", () => {
    expect(planAccess(sub("Pro"), now).audio).toBe(true);
    expect(planAccess(sub("Max"), now).audio).toBe(true);
    expect(planAccess(sub("Studio"), now).audio).toBe(true);
  });
  it("trial ends after 7 days", () => {
    const trial = sub("Pro");
    expect((new Date(trial.trial_ends_at).getTime() - now.getTime()) / 86400000).toBe(7);
    expect(planAccess(trial, new Date("2026-11-28T12:00:00Z")).active).toBe(false);
  });
  it("resets Básico usage in a new São Paulo ISO week, not by month", () => {
    expect(planAccess({ ...sub("Básico", 10), usage_week: "2026-46" }, now).used).toBe(0);
    expect(planAccess({ ...sub("Básico", 10), usage_month: "2026-10" }, now).used).toBe(10);
  });
  it("resets Pro usage at the next São Paulo ISO week", () => {
    expect(planAccess(sub("Pro", 20), new Date("2026-11-23T02:59:59Z")).canUpload).toBe(false);
    expect(planAccess(sub("Pro", 20), new Date("2026-11-23T03:00:00Z")).used).toBe(0);
    expect(planAccess(sub("Pro", 20), new Date("2026-11-23T03:00:00Z")).canUpload).toBe(true);
  });
  it("uses ISO week years at the São Paulo year boundary", () => {
    expect(spIsoWeek(new Date("2027-01-01T12:00:00Z"))).toBe("2026-53");
    expect(spIsoWeek(new Date("2027-01-04T03:00:00Z"))).toBe("2027-01");
  });
  it("Pro monthly totals do not block a fresh weekly allowance", () => {
    expect(planAccess({ ...sub("Pro", 19), videos_used_this_month: 80 }, now).canUpload).toBe(true);
  });
  it("allows mp4 and mov up to 500 MB", () => {
    expect(validateMedia(500 * 1024 * 1024, "video.mp4", "video")).toBe("");
    expect(validateMedia(500 * 1024 * 1024, "video.mov", "video")).toBe("");
    expect(validateMedia(500 * 1024 * 1024 + 1, "video.mp4", "video")).not.toBe("");
    expect(validateMedia(1, "video.exe", "video")).not.toBe("");
  });
  it("campaign defaults use R$34 per day", () => expect(DEFAULT_CAMPAIGN_FORM.orcamento).toBe(34));
  it("campaign defaults use 3-day tests", () => expect(DEFAULT_CAMPAIGN_FORM.diasTeste).toBe(3));
  it("approval queue follows approval order", () =>
    expect(
      approvalQueue([
        { id: "b", etapa: "Aprovado", ordem: 2 },
        { id: "draft", etapa: "Bruto", ordem: 0 },
        { id: "a", etapa: "Aprovado", ordem: 1 },
      ]).map((p) => p.id),
    ).toEqual(["a", "b"]));
  it("supports hourly toggles and custom valid times", () => {
    expect(toggleHour(["12:00", "18:00", "21:00"], "00:00")).toEqual([
      "00:00",
      "12:00",
      "18:00",
      "21:00",
    ]);
    expect(validTime("23:59")).toBe(true);
    expect(validTime("24:00")).toBe(false);
  });
  it("dashboard excludes current-day spend for yesterday", () => {
    const report = periodReport(
      [
        { id: "y", data: "2026-11-20", subId: "x", valor: 34 },
        { id: "t", data: "2026-11-21", subId: "x", valor: 100 },
      ],
      [{ id: "c", data: "2026-11-20", subId: "x", comissao: 68 }],
      "Ontem",
      "2026-11-21",
    );
    expect(report.gasto).toBe(34);
    expect(report.lucro).toBe(34);
    expect(report.roas).toBe(2);
  });
});

describe("Edit-only downloads", () => {
  const job = (destination: Job["destination"], created_at = "2026-11-21T12:00:00Z"): Job => ({
    id: created_at,
    product_id: "download",
    status: "completed",
    error_message: "",
    destination,
    created_at,
  });
  it("download-only approved videos never enter posting slots", () => {
    const queue = approvalQueue(
      [
        { id: "download", etapa: "Aprovado", aprovadoEm: "2026-11-21 09:00" },
        { id: "post", etapa: "Aprovado", aprovadoEm: "2026-11-21 09:00" },
      ],
      [job("download")],
    );
    expect(assignSlots(queue, "2026-11-21 10:00", H).map((v) => v.item.id)).toEqual(["post"]);
  });
  it("latest job determines destination", () => {
    expect(
      editingDestination("download", [job("post"), job("download", "2026-11-22T12:00:00Z")]),
    ).toBe("download");
  });
  it("only approved or final-preview videos with final files are downloadable", () => {
    expect(
      finishedVideos([
        { id: "approved", etapa: "Aprovado", finalPath: "u/f.mp4" },
        { id: "preview", etapa: "Editado", pipeline: "Prévia final", finalPath: "u/p.mp4" },
        { id: "missing", etapa: "Aprovado", finalPath: "" },
        { id: "raw", etapa: "Bruto", finalPath: "u/r.mp4" },
      ]).map((p) => p.id),
    ).toEqual(["approved", "preview"]);
  });
  it("individual downloads use safe product filenames and retain MOV", () => {
    expect(videoDownloadName("Vestido / festa", "u/video.mov")).toBe("Vestido - festa.mov");
  });
  it("both destinations share the same Pro weekly quota of 20 uploaded videos", () => {
    for (const destination of ["post", "download"] as const) {
      expect(job(destination).destination).toBe(destination);
      expect(
        planAccess(
          {
            user_id: "u",
            plan: "Pro",
            status: "active",
            trial_ends_at: "2026-11-28T00:00:00Z",
            videos_used_this_month: 20,
            usage_month: "2026-11",
            videos_used_this_week: 20,
            usage_week: "2026-47",
            sem_limite: false,
          },
          new Date("2026-11-21T12:00:00Z"),
        ).canUpload,
      ).toBe(false);
    }
  });
});
