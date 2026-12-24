import { createFileRoute } from "@tanstack/react-router";

import { handleIngestionRequest } from "@/lib/api/ingestion-handler";
import "@/polyfill";

export const Route = createFileRoute("/api/v1/$")({
  server: {
    handlers: {
      HEAD: ({ request }) => handleIngestionRequest(request),
      GET: ({ request }) => handleIngestionRequest(request),
      POST: ({ request }) => handleIngestionRequest(request),
      PUT: ({ request }) => handleIngestionRequest(request),
      PATCH: ({ request }) => handleIngestionRequest(request),
      DELETE: ({ request }) => handleIngestionRequest(request),
    },
  },
});
