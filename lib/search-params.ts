export function getStringParam(
  value: string | string[] | undefined
): string {
  if (!value) return "";
  return Array.isArray(value) ? value[0] ?? "" : value;
}

export function getPageParam(
  value: string | string[] | undefined,
  fallback = 1
): number {
  const raw = getStringParam(value);
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
