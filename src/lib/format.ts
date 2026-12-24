export type DateInput = string | Date;

export const formatDateTime = (value: DateInput): string => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleString();
};

export const formatDate = (value: DateInput): string => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleDateString();
};

export const formatDuration = (
  start: DateInput,
  end?: DateInput | null,
): string => {
  if (!end) {
    return "—";
  }
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return "—";
  }
  const diffMs = endMs - startMs;
  if (diffMs < 1000) {
    return `${diffMs}ms`;
  }
  if (diffMs < 60_000) {
    return `${(diffMs / 1000).toFixed(1)}s`;
  }
  const minutes = Math.floor(diffMs / 60_000);
  const seconds = Math.floor((diffMs % 60_000) / 1000);
  return `${minutes}m ${seconds}s`;
};

export const formatCost = (microUsd: number): string => {
  if (!Number.isFinite(microUsd) || microUsd === 0) {
    return "$0.00";
  }
  const usd = microUsd / 1_000_000;
  if (usd < 0.01) {
    return `$${usd.toFixed(6).replace(/0+$/, "").replace(/\.$/, "")}`;
  }
  return `$${usd.toFixed(2)}`;
};

export const formatTokens = (tokens?: number | null): string => {
  if (tokens === null || tokens === undefined) {
    return "—";
  }
  return new Intl.NumberFormat().format(tokens);
};
