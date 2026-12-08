import { useEffect, useRef, useState } from "react";
import { Mic, Square, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { signedMedia } from "@/lib/media";
export function VoiceRecorder({
  onRecorded,
  disabled,
  previewPath,
  narration = "",
}: {
  onRecorded: (f: File) => void;
  disabled: boolean;
  previewPath?: string | undefined;
  narration?: string;
}) {
  const recorder = useRef<MediaRecorder | null>(null);
  const starting = useRef(false);
  const mounted = useRef(true);
  const [preparing, setPreparing] = useState(false);
  const stream = useRef<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [preview, setPreview] = useState("");
  const [recorded, setRecorded] = useState("");
  useEffect(() => { let active = true; setPreview(""); if (previewPath) void signedMedia(previewPath, true).then((url) => { if (active) setPreview(url); }).catch(() => {}); return () => { active = false; }; }, [previewPath]);
  useEffect(() => () => { if (recorded) URL.revokeObjectURL(recorded); }, [recorded]);
  useEffect(
    () => { mounted.current = true; return () => {
      mounted.current = false;
      if (recorder.current) recorder.current.onstop = null;
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
    }; },
    [],
  );
  async function start() {
    if (starting.current || recorder.current?.state === "recording") return;
    starting.current = true; setPreparing(true);
    try {
      if (!navigator.mediaDevices || !window.MediaRecorder)
        throw new Error("Gravação não disponível neste navegador. Envie um arquivo de áudio.");
      const source = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { source.getTracks().forEach((t) => t.stop()); return; }
      stream.current = source;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const r = new MediaRecorder(source, mimeType ? { mimeType } : {});
      recorder.current = r;
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        if (!mounted.current) { source.getTracks().forEach((t) => t.stop()); return; }
        const file = new File(chunks, r.mimeType.includes("mp4") ? "minha-voz.m4a" : "minha-voz.webm", { type: r.mimeType });
        setRecorded(URL.createObjectURL(file));
        onRecorded(file);
        video.current?.pause();
        source.getTracks().forEach((t) => t.stop());
        setRecording(false);
      };
      if (video.current) { video.current.currentTime = 0; await video.current.play(); }
      if (!mounted.current) { source.getTracks().forEach((t) => t.stop()); return; }
      r.start();
      setRecording(true);
    } catch (e) {
      stream.current?.getTracks().forEach((t) => t.stop());
      video.current?.pause();
      toast.error(e instanceof Error ? e.message : "Não foi possível acessar o microfone.");
    } finally {
      starting.current = false;
      if (mounted.current) setPreparing(false);
    }
  }
  return (
    <div className="grid gap-4">
      <div className="grid items-start gap-4 sm:grid-cols-2">{preview && <video ref={video} src={preview} muted controls playsInline preload="metadata" className="aspect-[9/16] max-h-96 w-full rounded-lg bg-sidebar object-contain" />}
      <div aria-label="Teleprompter" className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-secondary p-4 text-lg leading-relaxed">{narration.replace(/\[[^\]]*\]/g, "")}</div></div>
      <div className="flex flex-wrap gap-2"><Button
      variant="outline"
      disabled={preparing || (disabled && !recording)}
      onClick={() => (recording ? recorder.current?.stop() : void start())}
    >
      {recording ? <Square /> : <Mic />}
      {recording ? "Parar" : "Gravar"}
    </Button>
    <Button variant="outline" disabled={!recorded || recording} onClick={() => void audio.current?.play()}><Play />Ouvir</Button>
    <Button variant="outline" disabled={disabled || preparing || recording || !recorded} onClick={() => { setRecorded(""); void start(); }}><RotateCcw />Regravar</Button></div>
    {recorded && <audio ref={audio} src={recorded} controls className="w-full" />}
    </div>
  );
}
