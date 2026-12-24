import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { ORPCError } from "@orpc/server";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";

import { encodeApiErrorBody, jsonError } from "@/lib/api/errors";
import { exceedsBodyLimit, isJsonContentType } from "@/lib/api/limits";
import { ingestionRouter } from "@/orpc/router/ingestion";

const schemaConverters = [new ZodToJsonSchemaConverter()];

const handler = new OpenAPIHandler(ingestionRouter, {
  interceptors: [
    async ({ next }) => {
      try {
        return await next();
      } catch (error) {
        if (error instanceof ORPCError && error.code === "BAD_REQUEST") {
          const errorData = error.data as { issues?: unknown } | undefined;
          throw new ORPCError("validation_error", {
            status: 422,
            message: "Validation failed",
            data: errorData?.issues ?? error.data ?? null,
          });
        }
        throw error;
      }
    },
  ],
  customErrorResponseBodyEncoder: encodeApiErrorBody,
});

const openApiGenerator = new OpenAPIGenerator({
  schemaConverters,
});

let cachedSpec: unknown = null;

const getOpenApiSpec = async (): Promise<unknown> => {
  if (cachedSpec === null) {
    cachedSpec = await openApiGenerator.generate(ingestionRouter, {
      info: {
        title: "Agent Ops Ingestion API",
        version: "1.0.0",
      },
      servers: [{ url: "/api/v1" }],
      security: [{ bearerAuth: [] }],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
          },
        },
      },
    });
  }
  return cachedSpec;
};

export const handleIngestionRequest = async (
  request: Request,
): Promise<Response> => {
  const url = new URL(request.url);
  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  if (request.method === "GET" && url.pathname === "/api/v1/openapi.json") {
    return Response.json(await getOpenApiSpec());
  }

  if (hasBody) {
    if (!isJsonContentType(request.headers.get("content-type"))) {
      return jsonError(
        415,
        "unsupported_media_type",
        "Content-Type must be application/json",
      );
    }

    const raw = await request.clone().text();
    if (exceedsBodyLimit(raw)) {
      return jsonError(413, "payload_too_large", "Request body exceeds 256 KB");
    }
    try {
      JSON.parse(raw);
    } catch {
      return jsonError(422, "validation_error", "Invalid JSON body", [
        { message: "Request body must be valid JSON", path: [] },
      ]);
    }
  }

  const { response } = await handler.handle(request, {
    prefix: "/api/v1",
    context: {
      headers: request.headers,
    },
  });

  return response ?? jsonError(404, "not_found", "Route not found");
};
