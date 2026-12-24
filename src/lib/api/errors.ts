import { ORPCError } from "@orpc/server";

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details: unknown;
  };
}

export const jsonError = (
  status: number,
  code: string,
  message: string,
  details: unknown = null,
): Response => {
  const body: ApiErrorEnvelope = { error: { code, message, details } };
  return Response.json(body, { status });
};

export const apiError = (
  code: string,
  status: number,
  message: string,
  data: unknown = null,
): ORPCError<string, unknown> => new ORPCError(code, { status, message, data });

export const encodeApiErrorBody = (
  error: ORPCError<string, unknown>,
): ApiErrorEnvelope => ({
  error: {
    code: error.code === "BAD_REQUEST" ? "validation_error" : error.code,
    message: error.message,
    details: error.data ?? null,
  },
});
