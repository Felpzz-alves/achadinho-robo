import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/brand";
import { seo } from "@/components/kit";

export const Route = createFileRoute("/reset-password")({
  head: () => seo("Nova senha", "Crie uma nova senha para a sua Central de Achadinhos."),
  component: Reset,
});

function Reset() {
  const nav = useNavigate();
  const [senha, setSenha] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex min-h-screen items-center justify-center px-5">
      <form className="w-full max-w-sm" onSubmit={async (e) => {
        e.preventDefault();
        if (senha.length < 6) { toast.error("A senha precisa de pelo menos 6 caracteres."); return; }
        setBusy(true);
        const { error } = await supabase.auth.updateUser({ password: senha });
        setBusy(false);
        if (error) { toast.error(error.message); return; }
        toast.success("Senha atualizada!"); void nav({ to: "/" });
      }}>
        <div className="mb-6 rounded-2xl bg-sidebar p-4 text-sidebar-foreground"><Brand /></div>
        <h1 className="mb-4 text-2xl font-bold">Criar nova senha</h1>
        <input className="field" type="password" autoComplete="new-password" placeholder="Nova senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <button className="btn btn-primary mt-3 w-full" disabled={busy}>Salvar nova senha</button>
      </form>
    </div>
  );
}
