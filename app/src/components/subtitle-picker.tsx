import { useState } from "react";
import { Shirt, Check, Save, AlignStartVertical, AlignCenterVertical, AlignEndVertical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Toggle } from "./v2-ui";
import { subtitleOptions, type SubtitleOptions } from "@/lib/subtitle-options";
import { supabase } from "@/integrations/supabase/client";
import { saveRow } from "@/lib/v2-data";

const styles = [{ value: "contorno", label: "Contorno" }, { value: "caixa", label: "Caixa" }, { value: "destaque", label: "Destaque" }, { value: "simples", label: "Simples" }] as const;
const colors = [{ value: "branco", label: "Branco" }, { value: "amarelo", label: "Amarelo" }, { value: "verde", label: "Verde" }, { value: "rosa", label: "Rosa" }, { value: "azul", label: "Azul" }] as const;
const positions = [{ value: "baixo", label: "Baixo", Icon: AlignEndVertical }, { value: "meio", label: "Meio", Icon: AlignCenterVertical }, { value: "alto", label: "Alto", Icon: AlignStartVertical }] as const;
const fonts = [{ value: "moderna", label: "Moderna" }, { value: "classica", label: "Clássica" }, { value: "elegante", label: "Elegante" }] as const;

export function SubtitlePicker({ value, onChange, hook = "", disabled = false }: { value?: SubtitleOptions | undefined; onChange: (value: SubtitleOptions) => void; hook?: string; disabled?: boolean }) {
  const options = subtitleOptions(value);
  const [saving, setSaving] = useState(false);
  const sample = options.maiusculas ? ["OLHA", "ESSE", "CAIMENTO!"] : ["Olha", "esse", "caimento!"];
  async function saveDefault() {
    setSaving(true);
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error("Entre na sua conta para salvar o padrão.");
      await saveRow("configuracoes", { user_id: data.user.id, legenda_opcoes: options });
      toast.success("Padrão de legendas salvo para seus novos produtos.");
    } catch { toast.error("Não foi possível salvar o padrão de legendas."); }
    finally { setSaving(false); }
  }
  return <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_180px]" aria-label="Opções de legenda">
    <div className="grid min-w-0 gap-4">
      <fieldset disabled={disabled}><legend className="mb-2 text-sm font-medium">Estilo</legend><div className="flex flex-wrap gap-2">{styles.map(({ value, label }) => <Button key={value} size="sm" variant={options.estilo === value ? "default" : "outline"} aria-pressed={options.estilo === value} onClick={() => onChange({ ...options, estilo: value })}>{label}</Button>)}</div></fieldset>
      <fieldset disabled={disabled}><legend className="mb-2 text-sm font-medium">{options.estilo === "destaque" ? "Cor do destaque" : "Cor"}</legend><div className="flex flex-wrap gap-2">{colors.map(({ value, label }) => <Button key={value} size="icon" variant="outline" aria-label={label} title={label} aria-pressed={options.cor === value} onClick={() => onChange({ ...options, cor: value })}><span className={`subtitle-swatch subtitle-color-${value}`}>{options.cor === value && <Check className="size-4" />}</span></Button>)}</div></fieldset>
      <fieldset disabled={disabled}><legend className="mb-2 text-sm font-medium">Posição</legend><div className="flex flex-wrap gap-2">{positions.map(({ value, label, Icon }) => <Button key={value} size="sm" variant={options.posicao === value ? "default" : "outline"} aria-pressed={options.posicao === value} onClick={() => onChange({ ...options, posicao: value })}><Icon />{label}</Button>)}</div></fieldset>
      <fieldset disabled={disabled}><legend className="mb-2 text-sm font-medium">Fonte</legend><div className="flex flex-wrap gap-2">{fonts.map(({ value, label }) => <Button key={value} size="sm" className={`subtitle-font-${value}`} variant={options.fonte === value ? "default" : "outline"} aria-pressed={options.fonte === value} onClick={() => onChange({ ...options, fonte: value })}>{label}</Button>)}</div></fieldset>
      <Toggle label="Maiúsculas" disabled={disabled} checked={options.maiusculas} onChange={(maiusculas) => onChange({ ...options, maiusculas })} />
      <Button variant="outline" disabled={disabled || saving} className="w-fit max-w-full whitespace-normal" onClick={() => void saveDefault()}><Save />{saving ? "Salvando…" : "Salvar como meu padrão"}</Button>
    </div>
    <figure className="mx-auto w-full max-w-44 lg:max-w-none"><div className="subtitle-frame" aria-label="Prévia da legenda"><Shirt className="subtitle-product" strokeWidth={1} /><div className="hook-text">{hook || "Achei a blusa mais linda da Shopee!"}</div><div className={`subtitle-line subtitle-style-${options.estilo} subtitle-color-${options.cor} subtitle-position-${options.posicao} subtitle-font-${options.fonte}`}>{sample.map((word, i) => <span key={i} className={options.estilo === "destaque" && i === 1 ? "subtitle-current" : ""}>{word}{i < sample.length - 1 ? " " : ""}</span>)}</div></div></figure>
  </div>;
}