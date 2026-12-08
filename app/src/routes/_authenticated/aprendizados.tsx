import { createFileRoute, redirect } from "@tanstack/react-router";
import { seo } from "@/components/kit";
export const Route = createFileRoute("/_authenticated/aprendizados")({
  head: () =>
    seo(
      "Central de Achadinhos",
      "Seus dados e backups continuam preservados na Central de Achadinhos.",
    ),
  beforeLoad: () => {
    throw redirect({ to: "/configuracoes" });
  },
});
