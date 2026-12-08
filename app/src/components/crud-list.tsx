import { useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Empty, FormFields, Modal, PageHeader, type FieldDef } from "./kit";
import { removeItem, uid, upsert } from "@/lib/store";

type Rec = Record<string, unknown> & { id: string };
export function CrudList<T extends Rec>({ coll, items, fields, title, subtitle, blank, render, top }: {
  coll: "refs" | "learnings"; items: T[]; fields: FieldDef[]; title: string; subtitle?: string; blank: Omit<T, "id">;
  render: (i: T) => ReactNode; top?: ReactNode;
}) {
  const [edit, setEdit] = useState<Rec | null>(null);
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} action={<button className="btn btn-primary" onClick={() => setEdit({ ...blank, id: "" })}><Plus className="size-4" />Novo</button>} />
      {top}
      {items.length === 0 && <Empty icon={coll === "refs" ? "🔎" : "💡"} title="Nada por aqui ainda" text={coll === "refs" ? "Salve anúncios de referência que você encontrar na Biblioteca de Anúncios." : "Registre cada teste: hipótese, resultado e o que você aprendeu."} />}
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((i) => (
          <div key={i.id} className="card">
            {render(i)}
            <div className="mt-3 flex gap-2">
              <button className="btn btn-soft" onClick={() => setEdit(i)}><Pencil className="size-4" />Editar</button>
              <button className="btn btn-danger" onClick={() => confirm("Excluir?") && removeItem(coll, i.id)}><Trash2 className="size-4" /></button>
            </div>
          </div>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar" : "Novo"}>
        {edit && (
          <>
            <FormFields fields={fields} value={edit} onChange={(v) => setEdit(v as Rec)} />
            <button className="btn btn-primary mt-4 w-full" onClick={() => { upsert(coll, { ...edit, id: edit.id || uid() } as never); setEdit(null); }}>Salvar</button>
          </>
        )}
      </Modal>
    </>
  );
}
