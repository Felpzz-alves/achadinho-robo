import { scheduledLabel, workerNotice } from "@/lib/worker-logic";
import { spNow } from "@/lib/logic";
export function WorkerStatus({
  pipeline = "",
  scheduledFor = "",
  message = "",
}: {
  pipeline?: string | undefined;
  scheduledFor?: string | undefined;
  message?: string | undefined;
}) {
  const label = pipeline === "Agendado" ? scheduledLabel(scheduledFor, spNow().date) : "";
  const notice = workerNotice(pipeline, message);
  return (
    <>
      {label && <p className="mt-3 text-sm font-medium text-primary">{label}</p>}
      {notice && (
        <p
          role={notice.error ? "alert" : "status"}
          className={`mt-3 rounded-lg p-3 text-sm whitespace-pre-wrap break-words ${notice.error ? "bg-danger-soft text-destructive" : "bg-secondary text-secondary-foreground"}`}
        >
          {notice.error && <strong>Não foi possível concluir. </strong>}
          {notice.message}
        </p>
      )}
    </>
  );
}
