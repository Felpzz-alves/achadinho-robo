import { Shirt } from "lucide-react";
import { Button } from "./ui/button";
export const TEMPLATES = [
  ["classico", "Clássico caixa branca"],
  ["editorial", "Redline editorial"],
  ["shopee", "Faixa vermelha Shopee"],
  ["preco", "Etiqueta de preço"],
  ["neon", "Neon rosa"],
  ["luxo", "Minimal luxo"],
  ["postit", "Post-it"],
  ["preto", "Caixa preta elegante"],
  ["contorno", "Contorno grosso"],
  ["selo", "Selo ACHADINHO"],
] as const;
export function TemplatePicker({
  value,
  onChange,
  handle,
}: {
  value: string;
  onChange: (v: string) => void;
  handle: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {TEMPLATES.map(([id, name]) => (
        <Button
          variant="ghost"
          key={id}
          aria-label={name}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`h-auto min-w-0 flex-col items-stretch gap-2 p-1 ${value === id ? "ring-2 ring-primary" : "ring-1 ring-border"}`}
        >
          <div className="hook-frame">
            <div className="hook-scene">
              <svg viewBox="0 0 120 180" className="h-4/5 w-4/5" aria-label="Vestido de exemplo">
                <path
                  d="M42 20 Q60 30 78 20 L91 58 L77 63 L80 85 L107 160 Q60 179 13 160 L40 85 L43 63 L29 58 Z"
                  fill="var(--gold)"
                  opacity="0.65"
                />
                <path
                  d="M45 27 Q60 36 75 27 M40 85 Q60 93 80 85"
                  stroke="var(--card)"
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
            </div>
            <div className={`hook-text hook-${id}`}>
              {id === "preco" ? "R$ 39,90 · um achado!" : "O look que você precisava ✨"}
            </div>
            <span className="absolute bottom-3 left-0 right-0 text-center text-[8px] font-medium text-foreground/60">
              {handle || "@seuperfil"}
            </span>
          </div>
          <span className="min-h-9 px-1 text-center text-[10px] font-medium">{name}</span>
        </Button>
      ))}
    </div>
  );
}
