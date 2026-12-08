import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { loadForUser, useStore } from "@/lib/store";
import { Brand } from "./brand";
import {
  Home,
  Package,
  CalendarClock,
  Megaphone,
  Search,
  Settings,
  MoreHorizontal,
  LogOut,
  Route as Journey,
  Cable,
  Gift,
  Crown,
  ChevronRight,
  Link2,
} from "lucide-react";
import { Modal } from "./kit";
import { Button } from "./ui/button";
import { hasActiveEditingJobs } from "@/lib/worker-logic";
import { subscriptionUnlocked } from "@/lib/billing-rules";
const NAV = [
  { to: "/", label: "Início", icon: Home },
  { to: "/como-funciona", label: "Como funciona", icon: Journey },
  { to: "/conectar-contas", label: "Conectar contas", icon: Cable },
  { to: "/indicacoes", label: "Indique e ganhe", icon: Gift },
  { to: "/investigador", label: "Investigador de produto", icon: Search },
  { to: "/produtos", label: "Edição", icon: Package },
  { to: "/postagem", label: "Postagem", icon: CalendarClock },
  { to: "/links-shopee", label: "Links Shopee", icon: Link2 },
  { to: "/campanhas", label: "Campanhas", icon: Megaphone },
  { to: "/planos", label: "Planos", icon: Crown },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;
const MOBILE = [NAV[0], NAV[5], NAV[6], NAV[8]] as const;
function useMenuHighlight(pathname: string) {
  const ref = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const measure = () => {
      const target = hovered ?? bar.querySelector<HTMLElement>('[data-status="active"]') ??
        bar.querySelector<HTMLElement>('[data-menu-more]');
      const next = target
        ? { top: target.offsetTop, left: target.offsetLeft, width: target.offsetWidth, height: target.offsetHeight }
        : { top: 0, left: 0, width: 0, height: 0 };
      setPosition((previous) => previous.top === next.top && previous.left === next.left &&
        previous.width === next.width && previous.height === next.height ? previous : next);
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(bar);
    bar.querySelectorAll<HTMLElement>('a, [data-menu-more]').forEach((item) => resize.observe(item));
    const mutation = new MutationObserver(measure);
    mutation.observe(bar, { attributes: true, subtree: true, attributeFilter: ["data-status"] });
    return () => { resize.disconnect(); mutation.disconnect(); };
  }, [hovered, pathname]);
  return { ref, position, setHovered };
}
export function AppShell({
  children,
  userId,
  email,
}: {
  children: ReactNode;
  userId: string;
  email: string;
}) {
  const [more, setMore] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const s = useStore();
  const qc = useQueryClient();
  const nav = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const desktopHighlight = useMenuHighlight(pathname);
  const mobileHighlight = useMenuHighlight(pathname);
  useEffect(() => {
    void loadForUser(userId, email);
  }, [userId, email]);
  const activeJobs = hasActiveEditingJobs(s.jobs);
  const unlocked = subscriptionUnlocked(s.subscription, new Date(clock));
  const billingPage = ["/planos", "/configuracoes", "/conectar-contas"].includes(pathname);
  useEffect(() => {
    if (s.subscription?.sem_limite) return;
    const timer = setInterval(() => setClock(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [s.subscription?.sem_limite]);
  useEffect(() => {
    if (!activeJobs) return;
    let running = false;
    const timer = setInterval(() => {
      if (running) return;
      running = true;
      void loadForUser(userId, email).finally(() => {
        running = false;
      });
    }, 15_000);
    return () => clearInterval(timer);
  }, [activeJobs, userId, email]);
  async function sair() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void nav({ to: "/login", replace: true });
  }
  const userBox = (
    <div className="mt-4 border-t border-sidebar-border pt-4">
      <div className="flex items-center gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-sidebar-accent font-semibold text-gold">
          {(s.profile.nome || email).slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{s.profile.nome || email}</div>
          <div className="truncate text-xs text-sidebar-foreground/60">{email}</div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void sair()}
          title="Sair"
          aria-label="Sair"
        >
          <LogOut />
        </Button>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto bg-sidebar px-5 py-7 text-sidebar-foreground md:flex">
        <Brand subtitle={s.profile.loja || "Sua central de operações"} />
        <p className="mb-3 mt-10 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">
          Seu caminho para vender
        </p>
        <nav ref={desktopHighlight.ref} onPointerLeave={() => desktopHighlight.setHovered(null)} className="relative isolate grid content-start gap-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 rounded-lg bg-sidebar-accent transition-[top,height] duration-200 ease-in-out motion-reduce:transition-none"
            style={{ top: desktopHighlight.position.top, height: desktopHighlight.position.height }}
          />
          {NAV.map((i) => (
            <Link
              key={i.to}
              to={i.to}
              activeOptions={{ exact: i.to === "/" }}
              onPointerEnter={(event) => { if (event.pointerType === "mouse") desktopHighlight.setHovered(event.currentTarget); }}
              className="relative z-10 flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-sidebar-foreground/70 data-[status=active]:bg-sidebar-primary data-[status=active]:text-sidebar-primary-foreground"
            >
              <i.icon className="size-[18px]" />
              {i.label}
              {i.to === "/planos" && <span className="ml-auto size-1.5 rounded-full bg-gold" />}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <Link
            to="/planos"
            className="mt-5 flex items-center gap-2 rounded-lg border border-sidebar-border p-3 text-sm"
          >
            <Crown className="size-4 text-gold" />
            <div className="flex-1">
              {s.subscription?.plan ?? "Pro"}
              <p className="text-[10px] text-sidebar-foreground/60">
                {s.subscription?.status === "trial" ? "3 dias grátis" : "Seu plano"}
              </p>
            </div>
            <ChevronRight className="size-4" />
          </Link>
          {userBox}
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between bg-sidebar px-4 py-4 text-sidebar-foreground md:hidden">
          <Brand subtitle={s.profile.loja} />
          <Link to="/planos" aria-label="Planos">
            <Crown className="size-5 text-gold" />
          </Link>
        </header>
        <div className="hidden items-center justify-between border-b border-border bg-card px-8 py-4 text-xs text-muted-foreground md:flex">
          <span>Seu negócio, com mais clareza.</span>
          <span>{s.profile.loja || "Central de Achadinhos"} · São Paulo</span>
        </div>
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-7 md:px-8 md:pb-12 md:pt-9">
          {s.loaded && (!unlocked || s.subscription?.status === "past_due") && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-danger-soft p-3 text-sm"><span>Seu plano está pendente</span><Button asChild size="sm" variant="outline"><Link to="/planos">Ver planos</Link></Button></div>}
          {s.loaded ? (
            unlocked || billingPage ? children : <p className="text-sm text-muted-foreground">Escolha um plano para continuar.</p>
          ) : (
            <div className="grid gap-4">
              <div className="h-24 animate-pulse rounded-xl bg-muted" />
              <div className="h-52 animate-pulse rounded-xl bg-muted" />
            </div>
          )}
        </main>
      </div>
      <nav ref={mobileHighlight.ref} onPointerLeave={() => mobileHighlight.setHovered(null)} className="fixed inset-x-0 bottom-0 z-40 isolate grid grid-cols-5 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 rounded-sm bg-primary/10 transition-[transform,width] duration-200 ease-in-out motion-reduce:transition-none"
          style={{ top: mobileHighlight.position.top, height: mobileHighlight.position.height, width: mobileHighlight.position.width, transform: `translateX(${mobileHighlight.position.left}px)` }}
        />
        {MOBILE.map((i) => (
          <Link
            key={i.to}
            to={i.to}
            activeOptions={{ exact: i.to === "/" }}
            onPointerEnter={(event) => { if (event.pointerType === "mouse") mobileHighlight.setHovered(event.currentTarget); }}
            className="relative z-10 flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] text-muted-foreground data-[status=active]:text-primary"
          >
            <i.icon className="size-5" />
            {i.label}
          </Link>
        ))}
        <Button
          variant="ghost"
          data-menu-more="true"
          onPointerEnter={(event) => { if (event.pointerType === "mouse") mobileHighlight.setHovered(event.currentTarget); }}
          className="relative z-10 h-16 flex-col gap-1 rounded-none text-[10px] text-muted-foreground hover:bg-transparent"
          onClick={() => setMore(true)}
        >
          <MoreHorizontal className="size-5" />
          Mais
        </Button>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title="Sua central">
        <nav className="grid gap-2">
          {NAV.map((i) => (
            <Link
              key={i.to}
              to={i.to}
              onClick={() => setMore(false)}
              className="flex items-center gap-3 rounded-lg bg-card p-3"
            >
              <i.icon className="size-5 text-primary" />
              {i.label}
              <ChevronRight className="ml-auto size-4 text-muted-foreground" />
            </Link>
          ))}
        </nav>
        <div className="mt-4 rounded-xl bg-sidebar p-4 text-sidebar-foreground">{userBox}</div>
      </Modal>
    </div>
  );
}
