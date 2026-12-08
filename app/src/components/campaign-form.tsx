import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { FormFields } from "./kit";
import { useStore, saveSettings } from "@/lib/store";
import { DEFAULT_CAMPAIGN_FORM } from "@/lib/logic";
import type { CampaignForm as Form } from "@/lib/v2-types";
export function CampaignForm() {
  const s = useStore();
  const [f, setF] = useState<Form>({ ...DEFAULT_CAMPAIGN_FORM, ...s.settings.campaignForm });
  const [interest, setInterest] = useState("");
  return (
    <section>
      <h2 className="mb-2 text-xl font-semibold">Seu formato de campanha</h2>
      <p className="mb-6 text-sm text-muted-foreground">
        Os padrões abaixo serão usados quando a criação automática for liberada.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="grid gap-4">
          <FormFields
            value={f}
            onChange={(v) => setF(v as Form)}
            fields={[
              {
                key: "objetivo",
                label: "Objetivo",
                type: "select",
                options: ["Tráfego", "Vendas", "Engajamento"],
              },
              {
                key: "otimizacao",
                label: "Otimização",
                type: "select",
                options: ["Visualizações da página de destino", "Cliques no link"],
              },
              { key: "orcamento", label: "Orçamento diário (R$)", type: "number" },
              { key: "pais", label: "País" },
              { key: "cidades", label: "Cidades (separadas por vírgula)" },
            ]}
          />
          {(["plataformas", "posicionamentos"] as const).map((key) => (
            <fieldset key={key}>
              <legend className="mb-3 text-sm font-semibold">
                {key === "plataformas" ? "Plataformas" : "Posicionamentos"}
              </legend>
              <div className="flex flex-wrap gap-4">
                {(key === "plataformas"
                  ? ["Facebook", "Instagram"]
                  : ["Reels", "Feed", "Stories"]
                ).map((value) => (
                  <label key={value} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={f[key].includes(value)}
                      onChange={(e) =>
                        setF({
                          ...f,
                          [key]: e.target.checked
                            ? [...f[key], value]
                            : f[key].filter((v) => v !== value),
                        })
                      }
                    />
                    {value}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="grid gap-4">
          <FormFields
            value={f}
            onChange={(v) => setF(v as Form)}
            fields={[
              { key: "idadeMin", label: "Idade mínima", type: "number" },
              { key: "idadeMax", label: "Idade máxima", type: "number" },
              {
                key: "genero",
                label: "Gênero",
                type: "select",
                options: ["Mulheres", "Homens", "Todos"],
              },
              {
                key: "cta",
                label: "Botão",
                type: "select",
                options: ["Comprar agora", "Saiba mais"],
              },
              { key: "diasTeste", label: "Duração do teste (dias)", type: "number" },
              {
                key: "diaPausa",
                label: "Recomendar pausa se comissão < gasto no dia",
                type: "number",
              },
              {
                key: "angulo",
                label: "Ângulo padrão do texto",
                type: "select",
                options: ["desejo", "social", "conforto", "preco"],
              },
            ]}
          />
          <label className="grid gap-2 text-sm">
            Interesses
            <input
              className="field"
              placeholder="Adicionar interesse e pressionar Enter"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (interest.trim())
                    setF({ ...f, interesses: [...new Set([...f.interesses, interest.trim()])] });
                  setInterest("");
                }
              }}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {f.interesses.map((v) => (
              <Button
                key={v}
                variant="secondary"
                size="sm"
                title="Remover interesse"
                onClick={() => setF({ ...f, interesses: f.interesses.filter((x) => x !== v) })}
              >
                {v} ×
              </Button>
            ))}
          </div>
        </div>
      </div>
      <Button
        className="mt-6"
        onClick={() => {
          if (
            f.orcamento <= 0 ||
            f.idadeMin < 18 ||
            f.idadeMax < f.idadeMin ||
            f.diasTeste < 1 ||
            f.diaPausa < 1 ||
            !f.plataformas.length ||
            !f.posicionamentos.length
          ) {
            toast.error("Confira orçamento, idades, dias de teste e seleções.");
            return;
          }
          saveSettings({ ...s.settings, campaignForm: f, orcamento: f.orcamento });
          toast.success("Formulário salvo");
        }}
      >
        Salvar formulário de campanha
      </Button>
      <p className="mt-3 text-xs text-muted-foreground">
        Os alertas usam D-1: dia 2 amarelo, dia 3+ vermelho. Você decide quando pausar e o robô executa o pedido.
      </p>
    </section>
  );
}
