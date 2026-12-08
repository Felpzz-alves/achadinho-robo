import { useState, type ReactNode } from "react";
import { Button } from "./ui/button";
import { X, Copy } from "lucide-react";
import { toast } from "sonner";
import { detectColumn, parseCSV } from "@/lib/logic";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string | undefined; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 md:items-center" onClick={onClose}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-background p-5 md:max-w-xl md:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <Button className="btn btn-ghost size-11 p-0" onClick={onClose} aria-label="Fechar"><X className="size-5" /></Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type FieldDef = { key: string; label: string; type?: "text" | "textarea" | "number" | "select" | "date" | "url"; options?: readonly string[] };
type Rec = Record<string, unknown>;

export function FormFields({ fields, value, onChange }: { fields: FieldDef[]; value: Rec; onChange: (v: Rec) => void }) {
  return (
    <div className="grid gap-3">
      {fields.map((f) => {
        const v = value[f.key] ?? "";
        const set = (x: unknown) => onChange({ ...value, [f.key]: x });
        return (
          <label key={f.key} className="grid gap-1 text-sm font-medium">
            {f.label}
            {f.type === "textarea" ? (
              <textarea className="field min-h-24" value={String(v)} onChange={(e) => set(e.target.value)} />
            ) : f.type === "select" ? (
              <select className="field" value={String(v)} onChange={(e) => set(e.target.value)}>
                {f.options?.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : (
              <input className="field" type={f.type ?? "text"} value={String(v)} step="any"
                onChange={(e) => set(f.type === "number" ? Number(e.target.value) : e.target.value)} />
            )}
          </label>
        );
      })}
    </div>
  );
}

export function copyText(t: string) {
  void navigator.clipboard.writeText(t).then(() => toast.success("Copiado!"));
}
export function CopyBtn({ text, label = "Copiar" }: { text: string; label?: string }) {
  return <Button className="btn btn-primary" onClick={() => copyText(text)}><Copy className="size-4" />{label}</Button>;
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className={`card ${tone === "good" ? "bg-success-soft" : tone === "bad" ? "bg-danger-soft" : ""}`}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className={`mt-1 font-display text-xl font-bold md:text-2xl ${tone === "good" ? "text-success" : tone === "bad" ? "text-destructive" : ""}`}>{value}</div>
    </div>
  );
}

export type CsvTarget = { key: string; label: string; patterns: RegExp[]; required?: boolean };
/** Upload a CSV, auto-detect columns, let the user remap, then hand rows back. */
export function CsvImporter({ targets, onImport, buttonLabel }: { targets: CsvTarget[]; buttonLabel: string; onImport: (rows: Record<string, string>[]) => void }) {
  const [csv, setCsv] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [map, setMap] = useState<Record<string, number>>({});
  async function onFile(f: File | undefined) {
    if (!f) return;
    const parsed = parseCSV(await f.text());
    setCsv(parsed);
    setMap(Object.fromEntries(targets.map((t) => [t.key, detectColumn(parsed.headers, t.patterns)])));
  }
  const missing = targets.some((t) => t.required && (map[t.key] ?? -1) < 0);
  return (
    <div className="grid gap-3">
      <input type="file" accept=".csv,text/csv" className="field" onChange={(e) => void onFile(e.target.files?.[0])} />
      {csv && (
        <>
          <p className="text-xs text-muted-foreground">{csv.rows.length} linhas lidas. Confira as colunas:</p>
          {targets.map((t) => (
            <label key={t.key} className="grid gap-1 text-sm font-medium">
              {t.label}{t.required ? " *" : ""}
              <select className="field" value={map[t.key] ?? -1} onChange={(e) => setMap({ ...map, [t.key]: Number(e.target.value) })}>
                <option value={-1}>— não usar —</option>
                {csv.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
              </select>
            </label>
          ))}
          <Button className="btn btn-primary" disabled={missing} onClick={() => {
            onImport(csv.rows.map((r) => Object.fromEntries(targets.map((t) => [t.key, (map[t.key] ?? -1) >= 0 ? r[map[t.key] ?? -1] ?? "" : ""]))));
            setCsv(null);
          }}>{buttonLabel}</Button>
        </>
      )}
    </div>
  );
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-10 text-center">
      <div className="text-4xl">{icon}</div>
      <div className="font-display text-lg font-bold">{title}</div>
      <p className="max-w-sm text-sm text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

export const seo = (title: string, description: string) => ({
  meta: [
    { title: `${title} · Central de Achadinhos` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · Central de Achadinhos` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
