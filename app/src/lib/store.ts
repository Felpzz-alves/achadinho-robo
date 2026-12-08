import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_TEMPLATE, type ConvEntry, type SpendEntry } from "./logic";
import { DEFAULT_SUBTITLE_OPTIONS, type SubtitleOptions } from "./subtitle-options";
import type {
  Audio,
  CampaignForm,
  CustomTemplate,
  Job,
  SharedRow,
  StyleRequest,
  Subscription,
} from "./v2-types";

export const ETAPAS = ["Bruto", "Editado", "Aprovado", "Postado"] as const;
export type Etapa = (typeof ETAPAS)[number];
export type Product = {
  id: string;
  nome: string;
  link: string;
  linkAfiliado?: string;
  subId: string;
  palavra: string;
  hashtags: string;
  hashtagsList?: string[];
  subcategoria?: string;
  hookText?: string;
  legendaVideo?: boolean;
  legendaOpcoes?: SubtitleOptions;
  falarPreco?: boolean;
  precoAtualizadoEm?: string;
  nomeProvisorio?: string;
  roteiro: string;
  etapa: Etapa;
  data: string;
  reelLink: string;
  aprovadoEm?: string | undefined;
  ordem?: number | undefined;
  categoria?: string;
  beneficios?: string;
  preco?: number;
  templateId?: string;
  rawPath?: string;
  previewPath?: string;
  finalPath?: string;
  audioPath?: string;
  voiceMode?: string;
  pipeline?: string;
  legenda?: string;
  adText?: string;
  errorMessage?: string;
  automaticCampaign?: boolean;
  zernioPostId?: string;
  scheduledFor?: string;
  voiceId?: string;
  modoPostagem?: "" | "fila" | "agora" | "agendado" | "manual";
  postarEm?: string;
};
export type CampStatus = "Ativa" | "Pausada" | "Rejeitada";
export type Campaign = {
  id: string;
  produtoId: string;
  produto: string;
  subId: string;
  link: string;
  objetivo: string;
  otimizacao: string;
  orcamento: number;
  plataformas: string;
  publico: string;
  cta: string;
  status: CampStatus;
  inicio: string;
  campanhaId: string;
  conjuntoId: string;
  anuncioId: string;
  texto: string;
};
export type RefAd = {
  id: string;
  produto: string;
  anunciante: string;
  inicio: string;
  dias: number;
  gancho: string;
  texto: string;
  cta: string;
  formato: string;
  oferta: string;
  observacao: string;
};
export type Learning = {
  id: string;
  data: string;
  campanha: string;
  criativo: string;
  hipotese: string;
  alteracao: string;
  resultado: string;
  aprendizado: string;
  status: string;
  proxima: string;
};
export type AdTextSaved = { id: string; titulo: string; texto: string };
export type Settings = {
  orcamento: number;
  horarios: string[];
  idade: string;
  genero: string;
  legendaTemplate: string;
  templateId?: string;
  automaticPosting?: boolean;
  legendaOpcoes?: SubtitleOptions;
  campaignForm?: CampaignForm;
};
export type Profile = {
  nome: string;
  loja: string;
  email: string;
  audioConsent?: boolean;
  zernioAccountId?: string;
  zernioUsername?: string;
  zernioAdsAccountId?: string;
  metaAdAccountId?: string;
  impostoNfPct?: number;
};
export type Post = {
  id: string;
  produtoId: string;
  produto: string;
  horario: string;
  reelLink: string;
};
export type State = {
  products: Product[];
  campaigns: Campaign[];
  refs: RefAd[];
  learnings: Learning[];
  spend: SpendEntry[];
  conversions: ConvEntry[];
  adTexts: AdTextSaved[];
  posts: Post[];
  settings: Settings;
  profile: Profile;
  loaded: boolean;
  admin: boolean;
  subscription: Subscription | null;
  ranking: SharedRow[];
  trending: SharedRow[];
  running: SharedRow[];
  styleRequests: StyleRequest[];
  audioLibrary: Audio[];
  jobs: Job[];
  customTemplates: CustomTemplate[];
  appSettings: Record<string, unknown>;
};

const CAMPS: [string, string, string, number, CampStatus, string][] = [
  ["Sutiã", "Sutiateste1", "https://s.shopee.com.br/7fbV8tApgS", 25, "Pausada", "18"],
  ["Calça alfaiataria", "calcateste1", "https://s.shopee.com.br/W8KcT1wZ9", 30, "Pausada", "18"],
  ["Bolsa meia-lua", "Bolsateste1", "https://s.shopee.com.br/70LpSnojpJ", 25, "Pausada", "19"],
  [
    "Colete",
    "conjuntoalfaiatariateste1",
    "https://s.shopee.com.br/1qdjvXS8HO",
    25,
    "Pausada",
    "20",
  ],
  [
    "Conjunto 4 cores",
    "riscadegizteste1",
    "https://s.shopee.com.br/5AuBu06xaL",
    25,
    "Pausada",
    "20",
  ],
  ["Short bege", "bicolorteste1", "https://s.shopee.com.br/gRmXc9SQ1", 25, "Pausada", "20"],
  ["Short preto", "listradoteste1", "https://s.shopee.com.br/3g5O71ISmK", 25, "Pausada", "20"],
  ["Body praia + short", "bodyteste1", "https://s.shopee.com.br/30piUBP6Ef", 34, "Ativa", "20"],
  [
    "Vestido midi plissado botões",
    "Vestidoteste1",
    "https://s.shopee.com.br/5fqTevnmkz",
    34,
    "Ativa",
    "20",
  ],
  [
    "Colete + bermuda",
    "alfaiatariateste2",
    "https://s.shopee.com.br/4B1fsDN4cS",
    34,
    "Ativa",
    "20",
  ],
  [
    "Vestido midi manga bufante",
    "vestidocoloridoteste1",
    "https://s.shopee.com.br/9fMcQTpdkN",
    34,
    "Ativa",
    "20",
  ],
  ["Saia midi linho", "vestidomiditeste1", "https://s.shopee.com.br/6q2R3KGsl8", 34, "Ativa", "20"],
  ["Biquíni + short", "biquiniteste1", "https://s.shopee.com.br/6AmkFxRWYb", 34, "Ativa", "20"],
];

/** Example data (for "Carregar dados de exemplo"). Ids are local and get remapped to uuids on insert. */
export function exampleData() {
  const products: Product[] = CAMPS.map(([nome, subId, link, , , d], i) => ({
    id: `p${i + 1}`,
    nome,
    link,
    subId,
    palavra: (nome.split(" ")[0] ?? "").toUpperCase() + " " + (i + 1),
    hashtags: "#modafeminina #achadinhos #shopee",
    roteiro: "",
    etapa: "Postado",
    data: `2026-11-${d}`,
    reelLink: "",
  }));
  const campaigns: Campaign[] = CAMPS.map(([nome, subId, link, orc, status, d], i) => ({
    id: `c${i + 1}`,
    produtoId: `p${i + 1}`,
    produto: nome,
    subId,
    link,
    objetivo: "Tráfego",
    otimizacao: "Visualização da página de destino",
    orcamento: orc,
    plataformas: "Facebook + Instagram",
    publico: "Brasil · Mulheres 18-45",
    cta: "Comprar agora",
    status,
    inicio: `2026-11-${d}`,
    campanhaId: "",
    conjuntoId: "",
    anuncioId: "",
    texto: "",
  }));
  const R = (
    produto: string,
    anunciante: string,
    dias: number,
    gancho: string,
    cta: string,
    formato: string,
    oferta = "",
    texto = "",
  ): RefAd => ({
    id: `r${produto}${anunciante}`,
    produto,
    anunciante,
    inicio: "",
    dias,
    gancho,
    texto,
    cta,
    formato,
    oferta,
    observacao: "",
  });
  const refs = [
    R(
      "Praia body + short",
      "Espia de mimos",
      25,
      "AMIGAAA, olha esse achadinho! 😍",
      "Comprar agora",
      "UGC 9:16 ~20s",
      "mais de 22 mil vendidos, menos de R$ 30",
    ),
    R(
      "Vestido plissado",
      "Raposa-BM",
      42,
      "Curto e direto",
      "Comprar agora",
      "UGC 23s",
      "",
      "Clique em comprar agora para receber o link 🤍✨",
    ),
    R(
      "Vestido de festa plissado",
      "Promos de Todo Dia",
      25,
      "Esse vestido de festa é a peça mais elegante que você vai encontrar por esse preço!",
      "Comprar agora",
      "UGC 21s",
      "Preço + nota 4.9",
    ),
    R(
      "Colete + bermuda",
      "Escolhas da Tamy",
      123,
      "✨ Elegância, conforto e sofisticação em um único look! ✨",
      "Saiba mais",
      "UGC 15s",
    ),
    R("Vestido midi", "Na medida do amor", 365, "um ESPETÁCULO 😮‍💨", "Comprar agora", "UGC 24s"),
    R(
      "Saia midi",
      "Marquesoli Magazine",
      16,
      "Comenta SAIA que eu te mando o link! 💕",
      "Comprar agora",
      "UGC 14s",
      "Custo-benefício",
    ),
    R(
      "Biquíni + short",
      "Ju Achoou e Indico",
      152,
      "Achado + ID do produto",
      "Comprar agora",
      "UGC 21s",
    ),
    R(
      "Peça clássica confortável",
      "Dondoca Moda Feminina",
      158,
      "Conforto + clássico",
      "Comprar agora",
      "UGC lifestyle",
      "Oferta direta 12x",
    ),
  ];
  const L = (
    id: string,
    data: string,
    campanha: string,
    criativo: string,
    hipotese: string,
    alteracao: string,
    resultado: string,
    aprendizado: string,
    status: string,
  ): Learning => ({
    id,
    data,
    campanha,
    criativo,
    hipotese,
    alteracao,
    resultado,
    aprendizado,
    status,
    proxima: "",
  });
  const learnings = [
    L(
      "l1",
      "2026-11-18",
      "Sutiã",
      'Reel "Achei o sutiã mais confortável da Shopee"',
      "Reel de demonstração gera comissão ≥ gasto",
      "",
      "19/11: R$15,65, 102 cliques, CPC R$0,14, CTR 3,4%",
      "Entrega barata, ainda sem venda medida",
      "Aguardando dados",
    ),
    L(
      "l2",
      "2026-11-18",
      "Calça alfaiataria",
      'Reel "lady boss"',
      "Ângulo desejo converte",
      "",
      "19/11: R$20,88, 102 cliques, CPC R$0,22, CTR 6,3%",
      "CTR quase 2x o do sutiã",
      "Aguardando dados",
    ),
    L(
      "l3",
      "2026-11-19",
      "Bolsa meia-lua",
      "Vídeo + texto limpo",
      "",
      "",
      "Anúncio 1 rejeitado por legenda com palavras disfarçadas",
      "Em anúncio, usar texto limpo",
      "Validado",
    ),
    L(
      "l4",
      "2026-11-20",
      "4 conjuntos",
      "Teste A (desejo) x B (prova social)",
      "Prova social vende mais por real gasto",
      "",
      "",
      "",
      "Aguardando dados",
    ),
    L(
      "l5",
      "2026-11-20",
      "Calça e bolsa",
      "",
      "",
      "Otimizar para visualização da página de destino",
      "Cliques Meta x Shopee: só 41-44% chegam na Shopee",
      "",
      "Aguardando dados",
    ),
  ];
  return { products, campaigns, refs, learnings };
}

export const DEFAULT_SETTINGS: Settings = {
  legendaOpcoes: { ...DEFAULT_SUBTITLE_OPTIONS },
  orcamento: 34,
  horarios: ["12:00", "18:00", "21:00"],
  idade: "18-45",
  genero: "Mulheres",
  legendaTemplate: DEFAULT_TEMPLATE,
};
export const emptyState = (): State => ({
  products: [],
  campaigns: [],
  refs: [],
  learnings: [],
  spend: [],
  conversions: [],
  adTexts: [],
  posts: [],
  settings: DEFAULT_SETTINGS,
  profile: { nome: "", loja: "", email: "" },
  loaded: false,
  admin: false,
  subscription: null,
  ranking: [],
  trending: [],
  running: [],
  styleRequests: [],
  audioLibrary: [],
  jobs: [],
  customTemplates: [],
  appSettings: {},
});

// ---------- Database-backed store (Lovable Cloud, RLS scopes rows to the signed-in user) ----------
type Coll =
  "products" | "campaigns" | "refs" | "learnings" | "spend" | "conversions" | "adTexts" | "posts";
const TABLE: Record<Coll, string> = {
  products: "produtos",
  campaigns: "campanhas",
  refs: "referencias",
  learnings: "aprendizados",
  spend: "gastos",
  conversions: "vendas",
  adTexts: "textos_anuncio",
  posts: "postagens",
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as { from: (t: string) => any };
const snake = (k: string) => k.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase());
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
function toRow(o: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(o)
      .filter(([k, v]) => v !== undefined && !["zernioPostId", "scheduledFor"].includes(k))
      .map(([k, v]) => [snake(k), v]),
  );
}
function fromRow<T>(r: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r))
    if (k !== "user_id" && k !== "created_at" && v !== null) out[camel(k)] = v;
  return out as T;
}

let cache: State = emptyState();
let serverCache: State | null = null;
let currentUser: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
function set(fn: (s: State) => State) {
  cache = fn(cache);
  emit();
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => cache,
    () => (serverCache ??= emptyState()),
  );
}

function fail(e: { message?: string } | null) {
  if (!e) return false;
  toast.error("Não foi possível salvar: " + (e.message ?? "erro"));
  if (currentUser) void loadForUser(currentUser, cache.profile.email);
  return true;
}

export async function loadForUser(userId: string, email: string) {
  if (currentUser !== userId) {
    cache = emptyState();
    emit();
  }
  currentUser = userId;
  const colls = Object.keys(TABLE) as Coll[];
  const [prof, conf, ...lists] = await Promise.all([
    db
      .from("profiles")
      .select(
        "nome, loja, audio_consent, zernio_account_id, zernio_username, zernio_ads_account_id, meta_ad_account_id, imposto_nf_pct",
      )
      .eq("id", userId)
      .maybeSingle(),
    db.from("configuracoes").select("*").eq("user_id", userId).maybeSingle(),
    ...colls.map((c) => db.from(TABLE[c]).select("*").order("created_at", { ascending: false })),
  ]);
  const next = emptyState();
  const names = [
    "subscriptions",
    "weekly_ranking",
    "trending_videos",
    "running_ads",
    "style_requests",
    "audio_library",
    "edit_jobs",
    "custom_templates",
    "app_settings",
    "user_roles",
  ];
  const extra = await Promise.all(names.map((name) => db.from(name).select("*")));
  const rows = (i: number) => extra[i]?.data ?? [];
  next.subscription = rows(0).find((r: Subscription) => r.user_id === userId) ?? null;
  next.ranking = rows(1);
  next.trending = rows(2);
  next.running = rows(3);
  next.styleRequests = rows(4);
  next.audioLibrary = rows(5);
  next.jobs = rows(6);
  next.customTemplates = rows(7);
  next.appSettings = Object.fromEntries(
    rows(8).map((r: { key: string; value: unknown }) => [r.key, r.value]),
  );
  next.admin = rows(9).some(
    (r: { user_id: string; role: string }) => r.user_id === userId && r.role === "admin",
  );
  colls.forEach((c, i) => {
    (next as unknown as Record<string, unknown>)[c] = (
      (lists[i]?.data ?? []) as Record<string, unknown>[]
    ).map((r) =>
      fromRow(
        c === "campaigns"
          ? {
              ...r,
              status:
                r["status"] === "ativa"
                  ? "Ativa"
                  : r["status"] === "erro"
                    ? "Rejeitada"
                    : "Pausada",
              orcamento: r["orcamento_diario"] ?? r["orcamento"],
            }
          : r,
      ),
    );
  });
  const cf = conf?.data as Record<string, unknown> | null;
  next.settings = cf
    ? {
        ...DEFAULT_SETTINGS,
        ...fromRow<Partial<Settings>>(cf),
        legendaTemplate: (cf["legenda_template"] as string | null) || DEFAULT_TEMPLATE,
      }
    : DEFAULT_SETTINGS;
  next.profile = {
    nome: prof?.data?.nome ?? "",
    loja: prof?.data?.loja ?? "",
    email,
    audioConsent: prof?.data?.audio_consent ?? false,
    zernioAccountId: prof?.data?.zernio_account_id ?? "",
    zernioUsername: prof?.data?.zernio_username ?? "",
    zernioAdsAccountId: prof?.data?.zernio_ads_account_id ?? "",
    metaAdAccountId: prof?.data?.meta_ad_account_id ?? "",
    impostoNfPct: Number(prof?.data?.imposto_nf_pct ?? 0),
  };
  next.loaded = true;
  if (currentUser !== userId) return;
  cache = next;
  emit();
}
export function clearStore() {
  currentUser = null;
  cache = emptyState();
  emit();
}

export function upsert<K extends Coll>(k: K, item: State[K][number]) {
  upsertMany(k, [item]);
}
export function upsertMany<K extends Coll>(k: K, items: State[K][number][]) {
  if (!items.length) return;
  set((s) => {
    const list = s[k] as { id: string }[];
    const ids = new Set(items.map((i) => i.id));
    const updated = list.map((x) => (ids.has(x.id) ? (items.find((i) => i.id === x.id) ?? x) : x));
    const added = items.filter((i) => !list.some((x) => x.id === i.id));
    return { ...s, [k]: [...added, ...updated] };
  });
  void db
    .from(TABLE[k])
    .upsert(items.map((i) => toRow(i)))
    .then(({ error }: { error: { message: string } | null }) => fail(error));
}
export function removeItem(k: Coll, id: string) {
  set((s) => ({ ...s, [k]: (s[k] as { id: string }[]).filter((x) => x.id !== id) }));
  void db
    .from(TABLE[k])
    .delete()
    .eq("id", id)
    .then(({ error }: { error: { message: string } | null }) => fail(error));
}
/** Replace all commissions of one sales day (re-importing a day must not double count). */
export function replaceConversionsForDate(date: string, items: ConvEntry[]) {
  set((s) => ({ ...s, conversions: [...items, ...s.conversions.filter((c) => c.data !== date)] }));
  void (async () => {
    const del = await db.from("vendas").delete().eq("data", date);
    if (fail(del.error)) return;
    if (items.length) fail((await db.from("vendas").insert(items.map(toRow))).error);
  })();
}
export function saveSettings(st: Settings) {
  set((s) => ({ ...s, settings: st }));
  const { legendaTemplate, ...rest } = st;
  void db
    .from("configuracoes")
    .upsert({
      ...toRow(rest),
      user_id: currentUser,
      legenda_template: legendaTemplate === DEFAULT_TEMPLATE ? null : legendaTemplate,
    })
    .then(({ error }: { error: { message: string } | null }) => fail(error));
}
export function saveProfile(p: { nome: string; loja: string; audioConsent?: boolean }) {
  set((s) => ({ ...s, profile: { ...s.profile, ...p } }));
  void db
    .from("profiles")
    .update(toRow(p))
    .eq("id", currentUser)
    .then(({ error }: { error: { message: string } | null }) => fail(error));
}

export const uid = () => crypto.randomUUID();

/** Insert example or backup data into the signed-in account, giving every row a fresh id. */
export async function importData(d: Partial<Pick<State, Coll>> & { settings?: Partial<Settings> }) {
  const idMap = new Map<string, string>();
  const re = (id: string) => {
    const existing = idMap.get(id);
    if (existing) return existing;
    const next = uid();
    idMap.set(id, next);
    return next;
  };
  const fix = <T extends { id: string }>(list: T[] | undefined, extra?: (x: T) => Partial<T>) =>
    (list ?? []).map((x) => ({ ...x, ...extra?.(x), id: re(x.id) }));
  const products = fix(d.products);
  const payload: Partial<Record<Coll, { id: string }[]>> = {
    products,
    campaigns: fix(d.campaigns, (c) => ({ produtoId: c.produtoId ? re(c.produtoId) : "" })),
    refs: fix(d.refs),
    learnings: fix(d.learnings),
    spend: fix(d.spend),
    conversions: fix(d.conversions),
    adTexts: fix(d.adTexts),
    posts: fix(d.posts, (p) => ({ produtoId: p.produtoId ? re(p.produtoId) : "" })),
  };
  for (const [k, items] of Object.entries(payload) as [Coll, { id: string }[]][]) {
    if (!items.length) continue;
    const importedRows = items.map((item) => {
      const row = toRow(item);
      if (k !== "campaigns") return row;
      // Backups/examples must not trigger paid ads or fabricate robot delivery.
      return {
        ...row,
        status: "pausada",
        acao: "",
        nome: row["nome"] || row["produto"] || "Campanha importada",
        link_url: row["link_url"] || row["link"] || "",
        orcamento_diario: Math.max(6, Number(row["orcamento_diario"] || row["orcamento"] || 25)),
        zernio_ad_id: "",
        platform_campaign_id: "",
        platform_adset_id: "",
        error_message: "",
        recomendacao: "",
        dia_teste: 0,
        ativada_em: "",
      };
    });
    const { error } = await db.from(TABLE[k]).insert(importedRows);
    if (error) throw new Error(error.message);
  }
  if (d.settings) saveSettings({ ...cache.settings, ...d.settings });
  if (currentUser) await loadForUser(currentUser, cache.profile.email);
}
