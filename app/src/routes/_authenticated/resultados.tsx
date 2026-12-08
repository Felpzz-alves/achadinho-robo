import { createFileRoute, redirect } from "@tanstack/react-router";
import { seo } from "@/components/kit";
export const Route = createFileRoute("/_authenticated/resultados")({
  head: () =>
    seo("Resultados em Campanhas", "Compare comissões e gasto na aba Resultados de Campanhas."),
  beforeLoad: () => {
    throw redirect({ to: "/campanhas" });
  },
});
