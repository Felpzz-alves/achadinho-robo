import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/brand";
import { seo } from "@/components/kit";
import { captureReferral, savedReferral, REFERRAL_STORAGE_KEY } from "@/lib/referrals";

export const Route = createFileRoute("/login")({
  head: () => seo("Entrar", "Entre na sua Central de Achadinhos para organizar vídeos, campanhas e resultados."),
  component: Login,
});

type Mode = "entrar" | "criar" | "esqueci";

function Login() {
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode>("entrar");
  const [f, setF] = useState({ email: "", senha: "", nome: "", loja: "" });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    captureReferral();
    if (new URLSearchParams(window.location.search).get("cadastro") === "true") setMode("criar");
    void supabase.auth.getUser().then(({ data }) => { if (data.user) void nav({ to: "/" }); });
  }, [nav]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    try {
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.senha });
        if (error) throw error;
        void nav({ to: "/" });
      } else if (mode === "criar") {
        if (f.senha.length < 6) throw new Error("A senha precisa de pelo menos 6 caracteres.");
        const { data, error } = await supabase.auth.signUp({
          email: f.email, password: f.senha,
          options: { emailRedirectTo: window.location.origin, data: { nome: f.nome, loja: f.loja, audio_consent: consent, referral_code: savedReferral() } },
        });
        if (error) throw error;
        try { window.localStorage.removeItem(REFERRAL_STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
        if (data.session) void nav({ to: "/" });
        else setMsg("Conta criada! Confirme pelo link que enviamos para o seu e-mail e depois entre.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMsg("Pronto! Se o e-mail existir, você vai receber um link para criar uma nova senha.");
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : "Erro";
      toast.error(m === "Invalid login credentials" ? "E-mail ou senha incorretos." : m);
    } finally { setBusy(false); }
  }

  const input = (k: keyof typeof f, label: string, type = "text", auto?: string) => (
    <label className="grid gap-1 text-sm font-medium">{label}
      <input className="field" type={type} required={k !== "loja"} autoComplete={auto} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground md:flex">
        <Brand />
        <div>
          <h1 className="text-4xl font-extrabold leading-tight">Do vídeo à comissão,<br /><span className="text-primary">tudo num lugar só.</span></h1>
          <p className="mt-4 max-w-sm opacity-80">Roteiros, legendas, horários de postagem, campanhas e lucro por produto — feito para afiliadas da Shopee.</p>
        </div>
        <div className="text-xs opacity-60">Central de Achadinhos</div>
      </div>
      <div className="flex flex-col justify-center bg-background px-5 py-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 rounded-2xl bg-sidebar p-4 text-sidebar-foreground md:hidden"><Brand /></div>
          <h2 className="text-3xl font-bold">{mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Esqueci minha senha"}</h2>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">
            {mode === "entrar" ? "Bem-vinda de volta! 👋" : mode === "criar" ? "Comece com 3 dias grátis." : "Enviaremos um link para o seu e-mail."}
          </p>
          <form onSubmit={submit} className="grid gap-3">
            {mode === "criar" && <>{input("nome", "Seu nome", "text", "name")}{input("loja", "Nome da loja / @ do Instagram")}</>}
            {input("email", "E-mail", "email", "email")}
            {mode !== "esqueci" && input("senha", "Senha", "password", mode === "criar" ? "new-password" : "current-password")}
            {mode === "criar" && <label className="flex items-start gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} />Autorizo usar os áudios gerados por mim na biblioteca de áudios (opcional).</label>}
            <button className="btn btn-primary mt-2 w-full" disabled={busy}>
              {busy ? "Aguarde..." : mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Enviar link"}
            </button>
          </form>
          {msg && <div className="mt-4 rounded-xl bg-success-soft p-3 text-sm text-success">{msg}</div>}
          <div className="mt-6 grid gap-2 text-center text-sm">
            {mode !== "entrar" && <button className="text-primary" onClick={() => setMode("entrar")}>Já tenho conta · Entrar</button>}
            {mode !== "criar" && <button className="text-primary" onClick={() => setMode("criar")}>Não tem conta? Criar conta</button>}
            {mode === "entrar" && <button className="text-muted-foreground" onClick={() => setMode("esqueci")}>Esqueci minha senha</button>}
          </div>
          <div className="mt-6 text-center text-xs text-muted-foreground">
            <Link to="/privacidade" className="hover:underline">Política de privacidade</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
