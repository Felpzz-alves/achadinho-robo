import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Save } from "lucide-react";
import { toast } from "sonner";
import { CopyBtn, PageHeader, seo } from "@/components/kit";
import { removeItem, uid, upsert, useStore } from "@/lib/store";
import { ANGLES, adText, hasDisguised, postCaption, type Angle } from "@/lib/logic";

export function CaptionEditor() {
  const s = useStore();
  const [prod, setProd] = useState("");
  const [palavra, setPalavra] = useState("ALFAIATARIA 21");
  const [tags, setTags] = useState("#alfaiataria #modafeminina");
  const [angle, setAngle] = useState<Angle>("desejo");
  const [ben, setBen] = useState<string>(ANGLES.desejo.lines.join("\n"));
  const [vendidos, setVendidos] = useState("");
  const [nota, setNota] = useState("");
  const [preco, setPreco] = useState("");
  const generatedPost = postCaption(palavra, tags, s.settings.legendaTemplate);
  const [postDraft, setPostDraft] = useState<string | null>(null);
  const post = postDraft ?? generatedPost;
  const [ad, setAd] = useState<string | null>(null);
  const generated = adText({ beneficios: ben.split("\n"), vendidos, nota, preco });
  const adFinal = ad ?? generated;
  const p = s.products.find((x) => x.id === prod);
  return (
    <>
      <PageHeader title="Legendas" subtitle="Post do Instagram e texto limpo do anúncio" />
      <div className="card mb-4 grid gap-3">
        <label className="grid gap-1 text-sm font-medium">
          Produto
          <select
            aria-label="Produto"
            className="field"
            value={prod}
            onChange={(e) => {
              setProd(e.target.value);
              setPostDraft(null);
              setAd(null);
              const x = s.products.find((y) => y.id === e.target.value);
              if (x) {
                setPalavra(x.palavra || (x.subcategoria || x.nome).toLocaleUpperCase("pt-BR"));
                setTags(x.hashtagsList?.join(" ") || x.hashtags);
                setPostDraft(x.legenda || null);
                setAd(x.adText || null);
              }
            }}
          >
            <option value="">—</option>
            {s.products.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Palavra-chave
          <input
            className="field"
            value={palavra}
            onChange={(e) => {
              setPalavra(e.target.value);
              setPostDraft(null);
            }}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Hashtags do produto
          <input
            className="field"
            value={tags}
            onChange={(e) => {
              setTags(e.target.value);
              setPostDraft(null);
            }}
          />
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold">A · Legenda do post</h2>
            <CopyBtn text={post} />
          </div>
          <textarea
            aria-label="Legenda do post"
            className="field min-h-64 text-sm"
            value={post}
            onChange={(e) => setPostDraft(e.target.value)}
          />
        </section>
        <section className="card grid gap-3">
          <h2 className="font-bold">B · Texto do anúncio (limpo)</h2>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ANGLES) as Angle[]).map((a) => (
              <Button
                key={a}
                className={`btn ${angle === a ? "btn-primary" : "btn-ghost"}`}
                onClick={() => {
                  setAngle(a);
                  setBen(ANGLES[a].lines.join("\n"));
                  setAd(null);
                }}
              >
                {ANGLES[a].label}
              </Button>
            ))}
          </div>
          <label className="grid gap-1 text-sm font-medium">
            Benefícios (um por linha, 3 a 5)
            <textarea
              className="field min-h-28"
              value={ben}
              onChange={(e) => {
                setBen(e.target.value);
                setAd(null);
              }}
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <input
              className="field"
              placeholder="Vendidos (22 mil)"
              value={vendidos}
              onChange={(e) => {
                setVendidos(e.target.value);
                setAd(null);
              }}
            />
            <input
              className="field"
              placeholder="Nota (4,9)"
              value={nota}
              onChange={(e) => {
                setNota(e.target.value);
                setAd(null);
              }}
            />
            <input
              className="field"
              placeholder="Preço (R$ 30)"
              value={preco}
              onChange={(e) => {
                setPreco(e.target.value);
                setAd(null);
              }}
            />
          </div>
          <textarea
            aria-label="Texto do anúncio"
            className="field min-h-48 text-sm"
            value={adFinal}
            onChange={(e) => setAd(e.target.value)}
          />
          {hasDisguised(adFinal) && (
            <div className="flex gap-2 rounded-xl bg-danger-soft p-3 text-sm text-destructive">
              <AlertTriangle className="size-5 shrink-0" />O texto tem “coment4”, “envi0”, “l!nk” ou
              “comenta”. O Meta rejeita anúncios assim.
            </div>
          )}
          <div className="flex gap-2">
            <CopyBtn text={adFinal} />
            <Button
              disabled={!p || hasDisguised(adFinal)}
              className="btn btn-soft"
              onClick={() => {
                if (p)
                  upsert("products", {
                    ...p,
                    palavra,
                    hashtags: tags,
                    hashtagsList: tags.split(/\s+/).filter(Boolean),
                    legenda: post,
                    adText: adFinal,
                  });
                upsert("adTexts", {
                  id: uid(),
                  titulo: `${p?.nome ?? palavra} · ${ANGLES[angle].label}`,
                  texto: adFinal,
                });
                toast.success("Legendas salvas no produto");
              }}
            >
              <Save className="size-4" />
              Salvar
            </Button>
          </div>
        </section>
      </div>
      {s.adTexts.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 font-bold">Textos salvos</h2>
          <div className="grid gap-2 md:grid-cols-2">
            {s.adTexts.map((t) => (
              <div key={t.id} className="card text-sm">
                <div className="mb-1 font-semibold">{t.titulo}</div>
                <pre className="line-clamp-4 whitespace-pre-wrap font-sans text-muted-foreground">
                  {t.texto}
                </pre>
                <div className="mt-2 flex gap-2">
                  <CopyBtn text={t.texto} />
                  <Button className="btn btn-danger" onClick={() => removeItem("adTexts", t.id)}>
                    Excluir
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
