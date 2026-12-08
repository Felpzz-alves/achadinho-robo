import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/kiwify-webhook")({
  server: { handlers: {
    POST: async ({ request }) => { const { handleKiwifyWebhook } = await import("@/lib/kiwify.server"); return handleKiwifyWebhook(request); },
  } },
});
