import JSZip from "jszip";
import { supabase } from "@/integrations/supabase/client";
import { LARGE_DOWNLOAD_BYTES, downloadBasename, videoDownloadName } from "./logic";
import type { Product } from "./store";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export async function deliverZip(blob: Blob) {
  const filename = "meus-videos-prontos.zip";
  const file = new File([blob], filename, { type: "application/zip" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}
export async function downloadVideo(product: Product) {
  if (!product.finalPath) throw new Error("Arquivo final indisponível.");
  const { data, error } = await supabase.storage
    .from("affiliate-media")
    .createSignedUrl(product.finalPath, 60, {
      download: videoDownloadName(product.nome, product.finalPath),
    });
  if (error) throw new Error(error.message);
  window.location.assign(data.signedUrl);
}

export async function prepareVideoZip(
  products: Product[],
  captions: boolean,
  progress: (value: number) => void,
) {
  const files = await Promise.all(
    products.map(async (p) => {
      if (!p.finalPath) throw new Error("Arquivo final indisponível.");
      const { data, error } = await supabase.storage
        .from("affiliate-media")
        .createSignedUrl(p.finalPath, 3600);
      if (error) throw new Error(error.message);
      const head = await fetch(data.signedUrl, { method: "HEAD" });
      if (!head.ok) throw new Error(`Não foi possível acessar ${p.nome}.`);
      return {
        product: p,
        url: data.signedUrl,
        size: Number(head.headers.get("content-length") || 0),
      };
    }),
  );
  const total = files.reduce((n, f) => n + f.size, 0);
  if (
    (total > LARGE_DOWNLOAD_BYTES || files.some((f) => !f.size)) &&
    !window.confirm(
      `Esta seleção ${total ? `tem aproximadamente ${(total / 1024 / 1024).toFixed(0)} MB` : "pode ser grande"}. O ZIP usa a memória do dispositivo e pode falhar. Prefira downloads individuais no celular. Continuar?`,
    )
  )
    return null;
  const zip = new JSZip();
  let received = 0;
  for (const [i, file] of files.entries()) {
    const response = await fetch(file.url);
    if (!response.ok || !response.body)
      throw new Error(`Falha ao baixar ${file.product.nome}. Tente novamente.`);
    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(new Uint8Array(value));
      received += value.length;
      progress(total ? Math.min(90, (received / total) * 90) : (i / files.length) * 90);
    }
    // Numeric prefixes preserve duplicate product names and pair each video with its caption.
    const base = `${String(i + 1).padStart(3, "0")}-${downloadBasename(file.product.nome)}`;
    const bytes = new Uint8Array(chunks.reduce((n, chunk) => n + chunk.length, 0));
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    zip.file(videoDownloadName(base, file.product.finalPath ?? ""), bytes);
    if (captions) zip.file(`${base}.txt`, file.product.legenda ?? "");
  }
  const blob = await zip.generateAsync({ type: "blob", compression: "STORE" }, (meta) =>
    progress(90 + meta.percent * 0.1),
  );
  progress(100);
  return blob;
}
