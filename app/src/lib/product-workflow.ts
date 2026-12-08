import type { Product } from "./store";
import type { Job } from "./v2-types";
import { hasEditingError, productGroup } from "./logic";

export const PRODUCT_TABS = ["Todos", "Brutos", "Edição", "Pendentes", "Aprovados", "Postados", "Erros", "Biblioteca de áudios"] as const;
export function pendingApproval(p: Product, jobs: Job[]) {
  return !hasEditingError(p, jobs) && !jobs.some((j) => j.product_id === p.id && ["queued", "processing"].includes(j.status)) &&
    !["Aprovado", "Postado"].includes(p.etapa) && !["Aprovado", "Agendado", "Postado"].includes(p.pipeline ?? "") &&
    !!p.finalPath;
}
export function productInTab(p: Product, tab: string, jobs: Job[]) {
  if (tab === "Todos") return true;
  if (tab === "Erros") return hasEditingError(p, jobs);
  if (tab === "Pendentes") return pendingApproval(p, jobs);
  if (tab === "Postados") return p.etapa === "Postado" || p.pipeline === "Postado";
  if (tab === "Aprovados") return (p.etapa === "Aprovado" || ["Aprovado", "Agendado"].includes(p.pipeline ?? "")) && p.etapa !== "Postado" && p.pipeline !== "Postado";
  if (pendingApproval(p, jobs) || hasEditingError(p, jobs) || ["Aprovado", "Postado"].includes(p.etapa) || ["Aprovado", "Agendado", "Postado"].includes(p.pipeline ?? "")) return false;
  if (tab === "Brutos") return productGroup(p) === "Brutos";
  return tab === "Edição";
}
export function processingProduct(id: string, jobs: Job[]) {
  return jobs.some((job) => job.product_id === id && job.status === "processing");
}
export function rawDeletionEligible(p: Product, jobs: Job[]) {
  return !!p.rawPath && !processingProduct(p.id, jobs) && !p.finalPath && !p.zernioPostId &&
    !["Aprovado", "Postado"].includes(p.etapa) && !["Aprovado", "Agendado", "Postado", "Prévia final"].includes(p.pipeline ?? "");
}
export function productDisplayName(name: string) {
  return name.replace(/\.(mp4|mov|m4v|webm|avi)$/i, "") || name;
}
export function priceDigits(value: string) {
  return Number(value.replace(/\D/g, "").slice(0, 12)) / 100;
}
export function priceDisplay(value?: number) {
  return value ? value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
}