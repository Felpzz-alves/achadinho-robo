import { supabase } from "@/integrations/supabase/client";
import { validateMedia } from "./logic";

export async function uploadMedia(file: File, kind: "video" | "audio", onProgress?: (percent: number) => void) {
  const reason = validateMedia(file.size, file.name, kind);
  if (reason) throw new Error(reason);
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Entre na sua conta para enviar arquivos.");
  const path = `${data.user.id}/${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() ?? "bin"}`;
  if (onProgress) {
    const { data: signed, error: signError } = await supabase.storage.from("affiliate-media").createSignedUploadUrl(path);
    if (signError) throw new Error("Não foi possível preparar o envio privado.");
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", signed.signedUrl);
      xhr.setRequestHeader("Content-Type", file.type || "video/mp4");
      xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
      xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Não foi possível enviar o arquivo."));
      xhr.onerror = () => reject(new Error("Envio interrompido. Confira sua conexão."));
      xhr.send(file);
    });
    onProgress(100);
    return path;
  }
  const { error } = await supabase.storage
    .from("affiliate-media")
    .upload(path, file, {
      contentType: file.type || (kind === "video" ? "video/mp4" : "audio/webm"),
    });
  if (error) throw new Error(error.message);
  return path;
}
export async function signedMedia(path: string, ownerOnly = false) {
  if (!path) return "";
  if (ownerOnly) {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user || path.split("/")[0] !== data.user.id) {
      throw new Error("Este vídeo não pertence à sua conta.");
    }
  }
  const { data, error } = await supabase.storage
    .from("affiliate-media")
    .createSignedUrl(path, 3600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}
