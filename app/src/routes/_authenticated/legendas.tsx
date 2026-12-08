import { createFileRoute, redirect } from "@tanstack/react-router";
import { seo } from "@/components/kit";
export const Route = createFileRoute("/_authenticated/legendas")({
  head: () => seo("Legendas em Postagem", "Prepare legendas na nova tela de Postagem."),
  beforeLoad: () => {
    throw redirect({ to: "/postagem" });
  },
});
