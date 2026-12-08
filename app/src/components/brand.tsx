export function Brand({ subtitle }: { subtitle?: string | undefined }) {
  return (
    <div className="flex items-center gap-2">
      <div className="grid size-9 place-items-center rounded-xl bg-brand font-display text-lg font-black text-primary-foreground">CA</div>
      <div className="min-w-0 leading-tight">
        <div className="font-display font-bold">Central de Achadinhos</div>
        <div className="truncate text-xs opacity-70">{subtitle || "Seus achadinhos em ordem"}</div>
      </div>
    </div>
  );
}
