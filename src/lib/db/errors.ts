export const isUniqueViolation = (error: unknown): boolean => {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== "object" || current === null) {
      return false;
    }
    const candidate = current as { code?: unknown; cause?: unknown };
    if (candidate.code === "23505") {
      return true;
    }
    current = candidate.cause;
  }
  return false;
};
