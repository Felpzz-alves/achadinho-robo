import { createFileRoute } from "@tanstack/react-router";

// Canonical external-worker URL: this prefix bypasses published-site auth.
export const Route = createFileRoute("/api/public/worker")({
  server: { handlers: {
    POST: async ({ request }) => {
      const { handleWorkerRequest } = await import("@/lib/worker-api.server");
      return handleWorkerRequest(request);
    },
  } },
});