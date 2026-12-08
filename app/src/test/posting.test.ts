import { describe, expect, it } from "vitest";
import { postingSections, postingCaption, postingChoice, automaticPostingChoice, selectablePostingVideos, batchPostingChoices } from "@/lib/logic";
describe("Posting choices", () => {
 it("selects only final videos with no provider ID and empty or manual choice", () => {
  const base = { finalPath: "own/final.mp4" };
  expect(selectablePostingVideos([
   { ...base, id: "empty", modoPostagem: "" }, { ...base, id: "manual", modoPostagem: "manual" },
   { ...base, id: "queued", modoPostagem: "fila" }, { ...base, id: "now", modoPostagem: "agora" },
   { ...base, id: "scheduled", modoPostagem: "agendado" }, { ...base, id: "linked", zernioPostId: "z" },
   { id: "raw", finalPath: "" },
  ]).map((v) => v.id)).toEqual(["empty", "manual"]);
 });
 it("records fila and agora for each selected video and requires connection", () => {
  expect(batchPostingChoices(2, "fila", true, ["12:00"])).toEqual([{ modo_postagem: "fila", postar_em: "" }, { modo_postagem: "fila", postar_em: "" }]);
  expect(batchPostingChoices(2, "agora", true, []).map((v) => v.modo_postagem)).toEqual(["agora", "agora"]);
  expect(() => batchPostingChoices(2, "fila", false, ["12:00"])).toThrow();
 });
 it("keeps the first chosen local time then uses user slots in order across days", () => {
  expect(batchPostingChoices(4, "agendado", true, ["21:00", "12:00", "18:00", "18:00"], new Date(2026, 11, 31), "18:30", new Date(2026, 10, 21)).map((v) => v.postar_em)).toEqual(["2026-12-31 18:30", "2026-12-31 21:00", "2027-01-01 12:00", "2027-01-01 18:00"]);
 });
 it("never reuses a slot equal to the first selected time", () => {
  expect(batchPostingChoices(2, "agendado", true, ["12:00"], new Date(2026, 11, 2), "12:00", new Date(2026, 10, 21)).map((v) => v.postar_em)).toEqual(["2026-12-02 12:00", "2026-12-03 12:00"]);
  expect(() => batchPostingChoices(2, "agendado", true, [], new Date(2026, 11, 2), "12:00")).toThrow();
  expect(() => batchPostingChoices(0, "agora", true, [])).toThrow();
 });
 it("automatic posting can only be enabled with a connected account", () => {
  expect(() => automaticPostingChoice(true, "")).toThrow();
  expect(automaticPostingChoice(true, "account-id")).toBe(true);
  expect(automaticPostingChoice(false, "")).toBe(false);
 });
 const p = { etapa: "Aprovado", reelLink: "", finalPath: "own/final.mp4" };
 it("ready means final file exists and no provider post ID", () => {
  expect(postingSections([{ ...p, id: "ready" }, { ...p, id: "linked", zernioPostId: "z" }, { ...p, id: "raw", finalPath: "" }]).ready.map((p) => p.id)).toEqual(["ready"]);
 });
 it("confirmed schedules need provider ID and Agendado, sorted by time", () => {
  expect(postingSections([{ ...p, id: "later", zernioPostId: "z2", pipeline: "Agendado", scheduledFor: "2026-12-02T12:00:00Z" }, { ...p, id: "request", pipeline: "Agendado" }, { ...p, id: "earlier", zernioPostId: "z1", pipeline: "Agendado", scheduledFor: "2026-12-01T12:00:00Z" }]).scheduled.map((p) => p.id)).toEqual(["earlier", "later"]);
 });
 it("posted requires Postado and reel_link", () => {
  expect(postingSections([{ ...p, id: "yes", etapa: "Postado", reelLink: "https://instagram.com/reel/x" }, { ...p, id: "missing", etapa: "Postado" }]).posted.map((p) => p.id)).toEqual(["yes"]);
 });
 it("caption fills keyword then subcategory then product name in caps and array hashtags", () => {
  const template = "{PALAVRA-CHAVE} {HASHTAGS}";
  expect(postingCaption({ nome: "Blusa", palavra: "amiga", subcategoria: "Moda", hashtagsList: ["#blusa", "#moda"] }, template)).toBe("AMIGA #blusa #moda");
  expect(postingCaption({ nome: "Blusa", palavra: "", subcategoria: "Calça" }, template)).toBe("CALÇA");
  expect(postingCaption({ nome: "Blusa", palavra: "" }, template)).toBe("BLUSA");
 });
 it("now records only the choice, not a provider result", () => {
  expect(postingChoice("agora", true)).toEqual({ modo_postagem: "agora", postar_em: "" });
 });
 it("manual remains available without connected Instagram", () => {
  expect(postingChoice("manual", false)).toEqual({ modo_postagem: "manual", postar_em: "" });
 });
 it("requires connection for posting and scheduling", () => {
  expect(() => postingChoice("agora", false)).toThrow();
  expect(() => postingChoice("agendado", false)).toThrow();
 });
 it("stores a future client-local date/time without UTC conversion", () => {
  expect(postingChoice("agendado", true, new Date(2026, 11, 2), "18:45", new Date(2026, 10, 21))).toEqual({ modo_postagem: "agendado", postar_em: "2026-12-02 18:45" });
  expect(() => postingChoice("agendado", true, new Date(2026, 10, 20), "18:45", new Date(2026, 10, 21))).toThrow();
  expect(() => postingChoice("agendado", true, new Date(2026, 11, 2), "25:00")).toThrow();
 });
});
