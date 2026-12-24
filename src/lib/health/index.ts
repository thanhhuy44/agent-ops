export type HealthPing = () => Promise<unknown>;

export const createHealthHandler =
  (ping: HealthPing): (() => Promise<Response>) =>
  async (): Promise<Response> => {
    try {
      await ping();
      return Response.json({ ok: true }, { status: 200 });
    } catch {
      return Response.json({ ok: false }, { status: 500 });
    }
  };
