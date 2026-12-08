import type { EditDestination } from "@/lib/v2-types";

export function DestinationPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: EditDestination;
  onChange: (value: EditDestination) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="mb-4 grid gap-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-semibold">Destino do vídeo</legend>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" checked={value === "post"} onChange={() => onChange("post")} />
          Postar automaticamente
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={value === "download"}
            onChange={() => onChange("download")}
          />
          Só editar e baixar
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        {value === "download"
          ? "Fora da fila de postagem · conta no limite de vídeos do plano."
          : "Publicação automática aguardando conexão com Instagram."}
      </p>
    </fieldset>
  );
}
