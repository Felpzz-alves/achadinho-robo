import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/worker")({
  server: { handlers: {
    POST: async ({ request }) => {
      const { handleWorkerRequest } = await import("@/lib/worker-api.server");
      return handleWorkerRequest(request);
    },
  } },
});