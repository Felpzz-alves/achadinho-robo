import { useEffect, useRef, useState, type ReactNode } from "react";
import { Film, Music, Clock3 } from "lucide-react";
import { Button } from "./ui/button";
import { signedMedia } from "@/lib/media";

export function Tabs({
  items,
  value,
  onChange,
  counts = {},
}: {
  items: readonly string[];
  value: string;
  onChange: (v: string) => void;
  counts?: Readonly<Record<string, number>>;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  const [hovered, setHovered] = useState<string | null>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  useEffect(() => {
    const measure = () => {
      const tab = tabRefs.current.get(hovered ?? value) ?? tabRefs.current.get(value);
      const next = tab ? { left: tab.offsetLeft, width: tab.offsetWidth } : { left: 0, width: 0 };
      setIndicator((previous) =>
        previous.left === next.left && previous.width === next.width ? previous : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (barRef.current) observer.observe(barRef.current);
    tabRefs.current.forEach((tab) => observer.observe(tab));
    return () => observer.disconnect();
  }, [hovered, value, items]);

  return (
    <div
      ref={barRef}
      className="relative isolate mb-6 flex min-w-0 max-w-full gap-1 overflow-x-auto border-b border-border"
      role="tablist"
      onPointerLeave={() => setHovered(null)}
    >
      {indicator.width > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 rounded-sm bg-primary/10 transition-[transform,width] duration-200 ease-in-out motion-reduce:transition-none"
          style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }}
        />
      )}
      {items.map((item) => (
        <Button
          key={item}
          ref={(tab) => {
            if (tab) tabRefs.current.set(item, tab);
            else tabRefs.current.delete(item);
          }}
          variant="ghost"
          role="tab"
          aria-selected={item === value}
          className={`relative z-10 shrink-0 rounded-none border-b-2 px-4 hover:bg-transparent ${item === value ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") setHovered(item);
          }}
          onClick={(event) => { onChange(item); event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}
        >
          {item}
          {(counts[item] ?? 0) > 0 && <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground" aria-label={`${counts[item]} erros`}>{counts[item]}</span>}
        </Button>
      ))}
    </div>
  );
}
export function Waiting({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl bg-secondary p-4">
      <Clock3 className="mt-0.5 size-5 shrink-0 text-primary" />
      <div>
        <p className="text-sm font-semibold">{title}</p>
        {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}
export function MediaPlayer({
  path,
  audio = false,
  portrait = false,
  ownerOnly = false,
  fallbackPath,
}: {
  path?: string | undefined;
  audio?: boolean;
  portrait?: boolean;
  ownerOnly?: boolean;
  fallbackPath?: string | undefined;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    setUrl("");
    if (path)
      void signedMedia(path, ownerOnly)
        .catch((error: unknown) => {
          if (fallbackPath) return signedMedia(fallbackPath, ownerOnly);
          throw error;
        })
        .then((u) => {
          if (active) setUrl(u);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [path, fallbackPath, ownerOnly]);
  if (!url)
    return (
      <div
        className={`grid place-items-center rounded-lg bg-secondary text-muted-foreground ${audio ? "h-16" : portrait ? "aspect-[9/16] w-full" : "aspect-video"}`}
      >
        {audio ? <Music className="size-6" /> : <Film className="size-8" />}
      </div>
    );
  return audio ? (
    <audio src={url} controls className="w-full" />
  ) : (
    <video
      src={url}
      controls
      muted={portrait}
      autoPlay={false}
      playsInline
      preload="metadata"
      className={portrait ? "aspect-[9/16] w-full rounded-lg bg-sidebar object-contain" : "max-h-96 w-full rounded-lg bg-sidebar"}
    />
  );
}
export function Toggle({
  label,
  checked,
  disabled,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex items-start justify-between gap-4 py-3">
      <span>
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-5 accent-primary"
      />
    </label>
  );
}
