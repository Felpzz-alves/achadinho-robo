import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import { refreshData } from "@/lib/v2-data";
import type { EditDestination } from "@/lib/v2-types";
import { DestinationPicker } from "./editing-destination";
import { Button } from "./ui/button";
import { DEFAULT_VOICE_ID } from "@/lib/worker-logic";

export function BulkEditing() {
  const s = useStore();
  const [destination, setDestination] = useState<EditDestination>("post");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const eligible = s.products.filter(
    (p) =>
      p.rawPath &&
      !s.jobs.some((j) => j.product_id === p.id && ["queued", "processing"].includes(j.status)),
  );
  async function send() {
    setBusy(true);
    try {
      const ids = eligible.filter((p) => selected.includes(p.id)).map((p) => p.id);
      if (!ids.length) return;
      const defaults = await supabase
        .from("produtos")
        .update({ voice_id: DEFAULT_VOICE_ID })
        .in("id", ids)
        .eq("voice_id", "");
      if (defaults.error) throw defaults.error;
      const { error: updateError } = await supabase
        .from("produtos")
        .update({ pipeline: "Na fila de edição" })
        .in("id", ids);
      if (updateError) throw updateError;
      const { error } = await supabase
        .from("edit_jobs")
        .insert(ids.map((product_id) => ({ product_id, destination, status: "queued" })));
      if (error) throw error;
      setSelected([]);
      await refreshData();
      toast.success("Vídeos enviados para edição");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível enviar para edição.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="my-6 border-y border-border py-4">
      <summary className="cursor-pointer text-sm font-semibold">
        Enviar vídeos para edição em lote
      </summary>
      <div className="mt-4">
        <DestinationPicker value={destination} onChange={setDestination} disabled={busy} />
        {eligible.length ? (
          <div className="mb-4 grid gap-2 sm:grid-cols-2">
            {eligible.map((p) => (
              <label className="flex items-center gap-2 text-sm" key={p.id}>
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={selected.includes(p.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id),
                    )
                  }
                />
                {p.nome}
              </label>
            ))}
          </div>
        ) : (
          <p className="mb-4 text-sm text-muted-foreground">
            Envie um vídeo bruto em Produtos e edição. Vídeos já na fila de edição não aparecem
            aqui.
          </p>
        )}
        <Button
          disabled={busy || !eligible.some((p) => selected.includes(p.id))}
          onClick={() => void send()}
        >
          <Send />
          {busy ? "Enviando…" : "Enviar selecionados para edição"}
        </Button>
      </div>
    </details>
  );
}
