import { AdminArea } from "@/components/admin-area";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, seo } from "@/components/kit";
import {
  exampleData,
  importData,
  saveProfile,
  saveSettings,
  useStore,
  type State,
} from "@/lib/store";
import { DEFAULT_TEMPLATE, postCaption } from "@/lib/logic";
import { Toggle } from "@/components/v2-ui";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () =>
    seo(
      "Configurações",
      "Perfil, orçamento padrão, horários de postagem, modelo de legenda e backup dos dados.",
    ),
  component: Config,
});

function Config() {
  const s = useStore();
  const [f, setF] = useState({ ...s.settings, horariosTxt: s.settings.horarios.join(", ") });
  const [p, setP] = useState({
    nome: s.profile.nome,
    loja: s.profile.loja,
    audioConsent: s.profile.audioConsent ?? false,
  });
  const [busy, setBusy] = useState(false);
  function exportar() {
    const { products, campaigns, refs, learnings, spend, conversions, adTexts, posts, settings } =
      s;
    const blob = new Blob(
      [
        JSON.stringify(
          { products, campaigns, refs, learnings, spend, conversions, adTexts, posts, settings },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `central-achadinhos-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  }
  async function run(fn: () => Promise<void>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao importar");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader
        title="Configurações"
        subtitle="Cuide do seu perfil, padrões de criação, autorizações e backup dos seus dados."
      />
      <div className="card grid gap-3">
        <h2 className="font-bold">Seu perfil</h2>
        <label className="grid gap-1 text-sm font-medium">
          Nome
          <input
            className="field"
            value={p.nome}
            onChange={(e) => setP({ ...p, nome: e.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Nome da loja / @ do Instagram
          <input
            className="field"
            value={p.loja}
            onChange={(e) => setP({ ...p, loja: e.target.value })}
          />
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={p.audioConsent}
            onChange={(e) => setP({ ...p, audioConsent: e.target.checked })}
          />
          Autorizo usar os áudios gerados por mim na biblioteca de áudios (LGPD).
        </label>
        <p className="text-xs text-muted-foreground">
          Opcional. Você pode retirar esta autorização a qualquer momento; seus áudios deixam de
          ficar disponíveis na biblioteca.
        </p>
        <Button
          className="btn btn-primary"
          onClick={() => {
            saveProfile(p);
            toast.success("Perfil salvo");
          }}
        >
          Salvar perfil
        </Button>
      </div>
      <div className="card mt-4 grid gap-3">
        <h2 className="font-bold">Padrões</h2>
        <Toggle label="Postagem automática" checked={f.automaticPosting ?? false} onChange={(automaticPosting) => setF({ ...f, automaticPosting })} hint={!s.profile.zernioAccountId ? "Conecte Instagram para o robô usar os horários abaixo." : "O robô usa os horários abaixo quando não há escolha de postagem."} />
        <label className="grid gap-1 text-sm font-medium">
          Orçamento padrão (R$/dia)
          <input
            className="field"
            type="number"
            value={f.orcamento}
            onChange={(e) => setF({ ...f, orcamento: Number(e.target.value) })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Horários de postagem (separados por vírgula)
          <input
            className="field"
            value={f.horariosTxt}
            onChange={(e) => setF({ ...f, horariosTxt: e.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Idade padrão
          <input
            className="field"
            value={f.idade}
            onChange={(e) => setF({ ...f, idade: e.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Gênero padrão
          <select
            className="field"
            value={f.genero}
            onChange={(e) => setF({ ...f, genero: e.target.value })}
          >
            <option>Mulheres</option>
            <option>Homens</option>
            <option>Todos</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Modelo da legenda do post
          <textarea
            className="field min-h-64 text-sm"
            value={f.legendaTemplate}
            onChange={(e) => setF({ ...f, legendaTemplate: e.target.value })}
          />
          <span className="text-xs font-normal text-muted-foreground">
            Use {"{PALAVRA-CHAVE}"} e {"{HASHTAGS}"} onde devem entrar os dados do produto.
          </span>
        </label>
        <Button
          className="btn btn-ghost"
          onClick={() => setF({ ...f, legendaTemplate: DEFAULT_TEMPLATE })}
        >
          Voltar ao modelo padrão
        </Button>
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Ver exemplo</summary>
          <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-muted p-3 font-sans">
            {postCaption("ALFAIATARIA 21", "#alfaiataria", f.legendaTemplate)}
          </pre>
        </details>
        <Button
          className="btn btn-primary"
          onClick={() => {
            const horarios = f.horariosTxt
              .split(",")
              .map((h) => h.trim())
              .filter((h) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(h))
              .map((h) => h.padStart(5, "0"))
              .sort();
            if (!horarios.length) {
              toast.error("Informe horários no formato 12:00");
              return;
            }
            saveSettings({
              ...s.settings,
              orcamento: f.orcamento,
              horarios,
              idade: f.idade,
              genero: f.genero,
              legendaTemplate: f.legendaTemplate.trim() || DEFAULT_TEMPLATE,
            });
            toast.success("Configurações salvas");
          }}
        >
          Salvar
        </Button>
      </div>
      <div className="card mt-4 grid gap-3">
        <h2 className="font-bold">Dados</h2>
        <Button
          className="btn btn-soft"
          disabled={busy}
          onClick={() =>
            confirm(
              "Adicionar produtos, campanhas, referências e aprendizados de exemplo à sua conta?",
            ) && void run(() => importData(exampleData()), "Dados de exemplo carregados")
          }
        >
          <Sparkles className="size-4" />
          Carregar dados de exemplo
        </Button>
        <Button className="btn btn-soft" onClick={exportar}>
          <Download className="size-4" />
          Exportar backup (JSON)
        </Button>
        <label className="btn btn-ghost">
          <Upload className="size-4" />
          Importar backup (JSON)
          <input
            type="file"
            accept="application/json"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void run(
                async () => importData(JSON.parse(await file.text()) as Partial<State>),
                "Backup importado",
              );
            }}
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Importar um backup adiciona os itens à sua conta (não apaga o que já existe).
        </p>
      </div>
      <AdminArea />
    </>
  );
}
