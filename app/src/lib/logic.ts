// Pure business logic (no React, no storage) — covered by src/test/logic.test.ts.
import { subscriptionUnlocked } from "./billing-rules";
export const TZ = "America/Sao_Paulo";

export function onboardingSteps(state: {
  profile: { zernioAccountId?: string; metaAdAccountId?: string };
  settings: { horarios: readonly string[] };
  products: readonly unknown[];
  campaigns: readonly unknown[];
}, shopeeConnected: boolean) {
  return [
    { title: "Conectar Instagram", done: !!state.profile.zernioAccountId, to: "/conectar-contas" },
    { title: "Conectar conta de anúncios Meta", done: !!state.profile.metaAdAccountId, to: "/conectar-contas" },
    { title: "Conectar API de afiliado Shopee", done: shopeeConnected, to: "/conectar-contas" },
    { title: "Escolher horários de postagem", done: state.settings.horarios.length > 0, to: "/configuracoes" },
    { title: "Enviar o 1º vídeo", done: state.products.length > 0, to: "/produtos" },
    { title: "Criar a 1ª campanha", done: state.campaigns.length > 0, to: "/campanhas" },
  ] as const;
}

export function affiliateSubId(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]/g, "").slice(0, 20) || "produto";
}

export function campaignAffiliateLink(product: { link: string; linkAfiliado?: string }) {
  return product.linkAfiliado || product.link;
}

export function brl(n: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n || 0);
}

/** Current São Paulo time as { date: "YYYY-MM-DD", time: "HH:mm" }. */
export function spNow(d: Date = new Date()): { date: string; time: string; stamp: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const date = `${g("year")}-${g("month")}-${g("day")}`;
  const time = `${g("hour")}:${g("minute")}`;
  return { date, time, stamp: `${date} ${time}` };
}

export function addDays(dateKey: string, n: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + n));
  return dt.toISOString().slice(0, 10);
}

export function fmtDate(dateKey?: string): string {
  if (!dateKey) return "—";
  const [y, m, d] = dateKey.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function fmtSlot(stamp: string, today: string): string {
  const [d, t] = stamp.split(" ");
  const label = d === today ? "Hoje" : d === addDays(today, 1) ? "Amanhã" : fmtDate(d).slice(0, 5);
  return `${label} · ${t?.replace(":00", "h")}`;
}

// ---------- Posting slots ----------
/** First slot strictly after the given "YYYY-MM-DD HH:mm" stamp. */
export function nextSlotAfter(stamp: string, horas: string[]): string {
  const [d = "", t = ""] = stamp.split(" ");
  const hs = [...horas].sort();
  const h = hs.find((x) => x > t);
  return h ? `${d} ${h}` : `${addDays(d, 1)} ${hs[0] ?? "12:00"}`;
}

/** One video per slot, in queue order; never before the video's approval time. */
export function assignSlots<T extends { aprovadoEm?: string | undefined }>(
  queue: T[],
  now: string,
  horas: string[],
) {
  let last = now;
  return queue.map((item) => {
    const base = item.aprovadoEm && item.aprovadoEm > last ? item.aprovadoEm : last;
    const slot = nextSlotAfter(base, horas);
    last = slot;
    return { item, slot };
  });
}

export function upcomingSlots(now: string, horas: string[], n: number): string[] {
  const out: string[] = [];
  let cur = now;
  for (let i = 0; i < n; i++) {
    cur = nextSlotAfter(cur, horas);
    out.push(cur);
  }
  return out;
}

// ---------- Results ----------
export type SpendEntry = {
  id: string;
  data: string;
  subId: string;
  valor: number;
  cliques?: number;
};
export type ConvEntry = { id: string; data: string; subId: string; comissao: number };
export type ResultStatus = "pausar" | "atencao" | "aprovado" | "testando" | "sem-dados";
export type ResultRow = {
  subId: string;
  dias: number;
  gasto: number;
  cliques: number;
  comissao: number;
  lucro: number;
  roas: number;
  status: ResultStatus;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Closed days = spend days before today. Commission = sales of those days (report arrives the day after). */
export function computeResult(
  subId: string,
  spend: SpendEntry[],
  conv: ConvEntry[],
  today: string,
): ResultRow {
  const s = spend.filter((e) => same(e.subId, subId) && e.data < today);
  const c = conv.filter((e) => same(e.subId, subId) && e.data < today);
  const dias = new Set(s.map((e) => e.data)).size;
  const gasto = s.reduce((a, e) => a + e.valor, 0);
  const cliques = s.reduce((a, e) => a + (e.cliques ?? 0), 0);
  const comissao = c.reduce((a, e) => a + e.comissao, 0);
  const lucro = comissao - gasto;
  let status: ResultStatus = "testando";
  if (dias === 0) status = "sem-dados";
  else if (dias >= 3 && comissao < gasto) status = "pausar";
  else if (dias === 2 && comissao < gasto) status = "atencao";
  else if (dias >= 3) status = "aprovado";
  return {
    subId,
    dias,
    gasto,
    cliques,
    comissao,
    lucro,
    roas: gasto > 0 ? comissao / gasto : 0,
    status,
  };
}

export function sumByDate<T extends { data: string }>(
  list: T[],
  date: string,
  pick: (e: T) => number,
) {
  return list.filter((e) => e.data === date).reduce((a, e) => a + pick(e), 0);
}

// ---------- Captions ----------
export const DEFAULT_TEMPLATE = `🚨SEGUE e coment4 “{PALAVRA-CHAVE}” que envi0 o l!nk 👇🏻

- Siga nosso perfil para que eu consiga te enviar os links corretamente no direct!

- Deixa um comentário que te envio o link automaticamente

✨Sempre olhe nas “Solicitações” lá no direct, para verificar se o link chegou por lá ok. Se não tiver chegado, só me pedir no direct que envio para você♥️

(PUBLICIDADE)

#acheinashopee {HASHTAGS}`;

export function postCaption(
  palavra: string,
  hashtags: string,
  template: string = DEFAULT_TEMPLATE,
): string {
  const kw = palavra.trim().toUpperCase() || "PALAVRA-CHAVE";
  return template
    .split("{PALAVRA-CHAVE}")
    .join(kw)
    .split("{HASHTAGS}")
    .join(hashtags.trim())
    .trim();
}

export const ANGLES = {
  desejo: {
    label: "Desejo / look",
    lines: [
      "Look elegante e moderno",
      "Valoriza o corpo",
      "Combina com tudo",
      "Perfeito pra trabalho e passeio",
    ],
  },
  social: {
    label: "Prova social",
    lines: ["Queridinho da Shopee", "Tecido de qualidade", "Veste muito bem", "Chega rapidinho"],
  },
  conforto: {
    label: "Conforto",
    lines: [
      "Super confortável o dia todo",
      "Tecido leve e macio",
      "Não aperta nem marca",
      "Fácil de lavar",
    ],
  },
  preco: {
    label: "Preço",
    lines: [
      "Preço de achadinho",
      "Parece peça de loja cara",
      "Frete grátis disponível",
      "Parcela sem juros",
    ],
  },
} as const;
export type Angle = keyof typeof ANGLES;

export function adText(o: {
  beneficios: string[];
  vendidos?: string;
  nota?: string;
  preco?: string;
}): string {
  const lines = o.beneficios
    .map((b) => b.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((b) => `✅ ${b}`);
  const extra: string[] = [];
  if (o.vendidos || o.nota) {
    const parts = [
      o.vendidos ? `mais de ${o.vendidos} vendidos` : "",
      o.nota ? `nota ${o.nota}` : "",
    ].filter(Boolean);
    extra.push(`⭐ ${parts.join(", ")}`);
  }
  if (o.preco) extra.push(`💸 Por menos de ${o.preco}`);
  return [
    "AMIGAAA, olha esse achadinho! 😍",
    "",
    ...lines,
    ...(extra.length ? ["", ...extra] : []),
    "",
    "Toque em Comprar agora 👇",
  ].join("\n");
}

export const hasDisguised = (t: string) => /coment4|envi0|l!nk|comenta/i.test(t);

// ---------- CSV ----------
export function parseCSV(text: string): { headers: string[]; rows: string[][] } {
  const src = text.replace(/^\uFEFF/, "");
  const first = src.split(/\r?\n/)[0] ?? "";
  const counts = [";", ",", "\t"]
    .map((d) => [d, first.split(d).length] as const)
    .sort((a, b) => b[1] - a[1]);
  const delim = counts[0]?.[0] ?? ",";
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (q) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  const headers = (rows.shift() ?? []).map((h) => h.trim());
  return { headers, rows };
}

export function parseNum(s: string | undefined): number {
  if (!s) return 0;
  let t = s.replace(/[R$\s%]/g, "");
  if (t.includes(",") && t.includes("."))
    t =
      t.lastIndexOf(",") > t.lastIndexOf(".")
        ? t.replace(/\./g, "").replace(",", ".")
        : t.replace(/,/g, "");
  else if (t.includes(",")) t = t.replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

export function detectColumn(headers: string[], patterns: RegExp[]): number {
  for (const p of patterns) {
    const i = headers.findIndex((h) => p.test(h));
    if (i >= 0) return i;
  }
  return -1;
}

export const PLAN_LIMITS = { Básico: 10, Pro: 20, Max: 50, Studio: 100 } as const;
export const DEFAULT_CAMPAIGN_FORM = {
  objetivo: "Tráfego",
  otimizacao: "Visualizações da página de destino",
  orcamento: 34,
  plataformas: ["Facebook", "Instagram"],
  posicionamentos: ["Reels", "Feed", "Stories"],
  pais: "Brasil",
  cidades: "",
  idadeMin: 18,
  idadeMax: 45,
  genero: "Mulheres",
  interesses: [] as string[],
  cta: "Comprar agora",
  diasTeste: 3,
  diaPausa: 3,
  angulo: "desejo",
};
export function spIsoWeek(now = new Date()) {
  const date = new Date(`${spNow(now).date}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const year = date.getUTCFullYear();
  const start = new Date(Date.UTC(year, 0, 1));
  const week = Math.ceil(((date.getTime() - start.getTime()) / 86400000 + 1) / 7);
  return `${year}-${String(week).padStart(2, "0")}`;
}
export function planAccess(sub: import("./v2-types").Subscription | null, now = new Date()) {
  if (!sub) return { active: false, canUpload: false, audio: false, used: 0, limit: 20, periodLabel: "nesta semana" };
  const active = subscriptionUnlocked(sub, now);
  const used = sub.usage_week === spIsoWeek(now) ? sub.videos_used_this_week : 0;
  const limit = sub.sem_limite ? Infinity : PLAN_LIMITS[sub.plan];
  return {
    active,
    canUpload: active && used < limit,
    audio: active && (sub.plan !== "Básico" || sub.sem_limite),
    used,
    limit,
    periodLabel: "nesta semana",
  };
}
export function validateMedia(size: number, filename: string, kind: "video" | "audio") {
  if (size > 500 * 1024 * 1024) return "O arquivo deve ter no máximo 500 MB.";
  if (kind === "video" && !/\.(mp4|mov)$/i.test(filename)) return "Envie um vídeo MP4 ou MOV.";
  if (kind === "audio" && !/\.(mp3|wav|m4a|ogg|webm)$/i.test(filename))
    return "Envie um áudio MP3, WAV, M4A, OGG ou WEBM.";
  return "";
}
export type Period = "Ontem" | "Semana" | "Mês" | "Todo o período";
export function periodReport(
  spend: SpendEntry[],
  conv: ConvEntry[],
  period: Period,
  today: string,
) {
  const end = addDays(today, -1);
  const start =
    period === "Ontem"
      ? end
      : period === "Semana"
        ? addDays(today, -7)
        : period === "Mês"
          ? today.slice(0, 7) + "-01"
          : "0000";
  const s = spend.filter((e) => e.data >= start && e.data <= end);
  const c = conv.filter((e) => e.data >= start && e.data <= end);
  const gasto = s.reduce((a, e) => a + e.valor, 0),
    comissao = c.reduce((a, e) => a + e.comissao, 0);
  const days = [...new Set([...s.map((e) => e.data), ...c.map((e) => e.data)])].sort();
  const daily = days.map((data) => ({
    data: fmtDate(data).slice(0, 5),
    gasto: sumByDate(s, data, (e) => e.valor),
    comissao: sumByDate(c, data, (e) => e.comissao),
  }));
  const products = [...new Set([...s.map((e) => e.subId), ...c.map((e) => e.subId)])]
    .map((subId) => ({
      subId,
      lucro:
        c.filter((e) => same(e.subId, subId)).reduce((a, e) => a + e.comissao, 0) -
        s.filter((e) => same(e.subId, subId)).reduce((a, e) => a + e.valor, 0),
    }))
    .sort((a, b) => b.lucro - a.lucro);
  return {
    gasto,
    comissao,
    lucro: comissao - gasto,
    roas: gasto ? comissao / gasto : 0,
    daily,
    products,
  };
}
export function toggleHour(hours: string[], hour: string) {
  const next = hours.includes(hour) ? hours.filter((h) => h !== hour) : [...hours, hour];
  return next.sort();
}
export function validTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
export function approvalQueue<
  T extends {
    etapa: string;
    pipeline?: string | undefined;
    ordem?: number | undefined;
    aprovadoEm?: string | undefined;
  },
>(products: T[], jobs: import("./v2-types").Job[] = []) {
  return products
    .filter(
      (p) =>
        (p.pipeline === "Agendado" ||
          p.pipeline === "Aprovado" ||
          (p.etapa === "Aprovado" && !["Postado", "Erro"].includes(p.pipeline ?? ""))) &&
        editingDestination("id" in p ? String(p.id) : "", jobs) !== "download",
    )
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
}

export function editingDestination(
  productId: string,
  jobs: import("./v2-types").Job[],
): import("./v2-types").EditDestination {
  return (
    [...jobs]
      .filter((j) => j.product_id === productId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.destination ?? "post"
  );
}
export function finishedVideos<T extends { etapa: string; pipeline?: string; finalPath?: string }>(
  products: T[],
) {
  return products.filter(
    (p) =>
      !!p.finalPath &&
      (p.etapa === "Aprovado" || p.pipeline === "Aprovado" || p.pipeline === "Prévia final"),
  );
}
export function downloadBasename(name: string) {
  return (
    name
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
      .replace(/[. ]+$/g, "")
      .trim()
      .slice(0, 120) || "video"
  );
}
export function videoDownloadName(name: string, path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  return `${downloadBasename(name)}.${extension === "mov" ? "mov" : "mp4"}`;
}
export const LARGE_DOWNLOAD_BYTES = 500 * 1024 * 1024;

export function isEditingProduct(product: { pipeline?: string }) {
  return ["Em edição", "Na fila de edição", "Prévia sem voz", "Dublagem", "Prévia final"].includes(product.pipeline ?? "");
}
export function editingPreviewPaths(product: { id: string; finalPath?: string; previewPath?: string }) {
  const prefix = new RegExp(`^[0-9a-f-]{36}/edits/${product.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/[^/]+\\.mp4$`, "i");
  return [...new Set([product.finalPath, product.previewPath].filter((path): path is string =>
    !!path && prefix.test(path) && !path.split("/").some((part) => part === "." || part === ".."),
  ))];
}
export function productGroup(product: { etapa: string; pipeline?: string; previewPath?: string; finalPath?: string }) {
  if (product.finalPath || product.etapa === "Aprovado" || product.pipeline === "Aprovado") return "Finalizados";
  return product.previewPath ? "Prévias" : "Brutos";
}
export function uploadAllowance(requested: number, access: { active: boolean; limit: number; used: number }) {
  const available = access.active ? Math.max(0, access.limit - access.used) : 0;
  return { accepted: Math.min(requested, available), rejected: Math.max(0, requested - available) };
}

export function latestEditingJob(productId: string, jobs: import("./v2-types").Job[]) {
  return jobs.filter((job) => job.product_id === productId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}
export function hasEditingError(product: { id: string; pipeline?: string }, jobs: import("./v2-types").Job[]) {
  return product.pipeline === "Erro" || latestEditingJob(product.id, jobs)?.status === "failed";
}
export function editingErrorMessage(message = "") {
  if (/elevenlabs|voice|voz|credit|crédito|quota/i.test(message)) return "Não foi possível gerar a voz. Confira sua chave, a voz escolhida e os créditos no ElevenLabs.";
  if (/timeout|timed out|tempo|network|fetch|connection/i.test(message)) return "A edição foi interrompida por uma falha de conexão ou demorou demais. Tente novamente.";
  if (/download|upload|storage|file|arquivo|vídeo|video|ffmpeg/i.test(message)) return "Não foi possível preparar o vídeo ou o áudio. Confira os arquivos enviados e tente novamente.";
  if (/unauthorized|forbidden|credential|auth|chave|permiss/i.test(message)) return "Não foi possível acessar um serviço de edição. Confira as contas conectadas antes de tentar novamente.";
  // Never display provider responses, stack traces or potentially signed URLs.
  return "O robô não conseguiu concluir a edição. Tente novamente ou abra a edição para revisar o produto.";
}
export function editingRetryJob(productId: string, jobs: import("./v2-types").Job[], id: string) {
  return { id, product_id: productId, status: "queued", destination: editingDestination(productId, jobs) };
}

export function postingSections<T extends { finalPath?: string; zernioPostId?: string; pipeline?: string; scheduledFor?: string; etapa: string; reelLink: string }>(products: T[]) {
  return {
    ready: products.filter((p) => !!p.finalPath && !p.zernioPostId),
    scheduled: products.filter((p) => !!p.zernioPostId && p.pipeline === "Agendado").sort((a, b) => (a.scheduledFor ?? "").localeCompare(b.scheduledFor ?? "")),
    posted: products.filter((p) => p.etapa === "Postado" && !!p.reelLink),
  };
}
export function postingCaption(product: { palavra: string; subcategoria?: string; nome: string; hashtagsList?: string[] }, template: string) {
  return postCaption(product.palavra.trim() || product.subcategoria?.trim() || product.nome, product.hashtagsList?.join(" ") ?? "", template);
}
export function automaticPostingChoice(enabled: boolean, accountId?: string) {
  if (enabled && !accountId?.trim()) throw new Error("Conecte Instagram antes de ativar a postagem automática.");
  return enabled;
}
export function postingChoice(mode: "fila" | "agora" | "agendado" | "manual", connected: boolean, date?: Date, time = "", now = new Date()) {
  if (mode !== "manual" && !connected) throw new Error("Conecte Instagram antes de postar ou agendar.");
  if (mode !== "agendado") return { modo_postagem: mode, postar_em: "" };
  if (!date || !validTime(time)) throw new Error("Escolha uma data e um horário válidos.");
  const [hour, minute] = time.split(":").map(Number);
  if (hour === undefined || minute === undefined) throw new Error("Horário inválido.");
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute);
  if (local <= now) throw new Error("Escolha um horário no futuro.");
  const pad = (v: number) => String(v).padStart(2, "0");
  return { modo_postagem: mode, postar_em: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}` };
}

export function selectablePostingVideos<T extends { finalPath?: string; zernioPostId?: string; modoPostagem?: string }>(products: T[]) {
  return products.filter((p) => !!p.finalPath && !p.zernioPostId && (!p.modoPostagem || p.modoPostagem === "manual"));
}

export function batchPostingChoices(count: number, mode: "fila" | "agora" | "agendado", connected: boolean, hours: string[], date?: Date, time = "", now = new Date()) {
  if (!Number.isInteger(count) || count < 1) throw new Error("Selecione pelo menos um vídeo.");
  const first = postingChoice(mode, connected, date, time, now);
  if (mode !== "agendado") return Array.from({ length: count }, () => ({ ...first }));
  const slots = [...new Set(hours.filter(validTime))].sort();
  if (count > 1 && !slots.length) throw new Error("Escolha seus horários antes de agendar vários vídeos.");
  if (!date) throw new Error("Escolha uma data válida.");
  const [hour, minute] = time.split(":").map(Number);
  if (hour === undefined || minute === undefined) throw new Error("Horário inválido.");
  let cursor = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute);
  const choices = [first];
  for (let i = 1; i < count; i++) {
    let next: Date | undefined;
    for (const slot of slots) {
      const [h, m] = slot.split(":").map(Number);
      if (h === undefined || m === undefined) continue;
      const candidate = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), h, m);
      if (candidate > cursor) { next = candidate; break; }
    }
    if (!next) {
      const slot = slots[0];
      if (!slot) throw new Error("Escolha seus horários.");
      const [h, m] = slot.split(":").map(Number);
      if (h === undefined || m === undefined) throw new Error("Horário inválido.");
      next = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1, h, m);
    }
    cursor = next;
    const pad = (v: number) => String(v).padStart(2, "0");
    choices.push(postingChoice("agendado", connected, cursor, `${pad(cursor.getHours())}:${pad(cursor.getMinutes())}`, now));
  }
  return choices;
}
