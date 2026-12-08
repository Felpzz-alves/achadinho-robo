export const DEFAULT_VOICE_ID = "ORgG8rwdAiMYRug8RJwR";
export function hasActiveEditingJobs(jobs: { status: string }[]) {
  return jobs.some((job) => job.status === "queued" || job.status === "processing");
}
export function hasWorkerUpdate(pipeline: string) {
  return ["Em edição", "Prévia sem voz", "Dublagem", "Prévia final", "Erro"].includes(pipeline);
}
export function scheduledLabel(scheduledFor: string, today: string) {
  const match = /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d)$/.exec(scheduledFor);
  if (!match) return "";
  const [, date, hour, minute] = match;
  if (!date || !hour || !minute) return "";
  const day = date === today ? "hoje" : date.split("-").reverse().join("/");
  return `Agendado para ${day} ${Number(hour)}h${minute === "00" ? "" : minute}`;
}
export function workerNotice(pipeline: string, message: string) {
  return message ? { message, error: pipeline === "Erro" } : null;
}
export type InstagramAccount = { _id: string; username: string; platform: string };
export function chooseInstagramAccount(
  accounts: InstagramAccount[],
  requestedId: string,
  storedId: string,
) {
  const instagram = accounts.filter((account) => account.platform === "instagram");
  if (requestedId) return instagram.find((account) => account._id === requestedId) ?? null;
  if (storedId) return instagram.find((account) => account._id === storedId) ?? null;
  return instagram.length === 1 ? (instagram[0] ?? null) : null;
}
