const requests = new Map<string, number[]>();

export function reservePublicApiRequest(
  request: Request,
  limit = 20,
  windowMs = 10 * 60 * 1000,
) {
  const now = Date.now();
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  const key = `client:${request.headers.get("x-real-ip")?.trim() || forwardedFor || "unknown"}`;
  const recent = (requests.get(key) ?? []).filter((timestamp) => timestamp > now - windowMs);
  if (recent.length >= limit) return false;
  requests.set(key, [...recent, now]);
  return true;
}
