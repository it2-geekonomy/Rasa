import { API_BASE } from "@/lib/admin/api";

/** Browser uses `/api` rewrite; SSR in Docker uses `BACKEND_INTERNAL_URL`. */
function resolvePublicApiBase(): string {
  if (typeof window !== "undefined") {
    return API_BASE;
  }
  const internal = process.env.BACKEND_INTERNAL_URL?.trim();
  if (internal) {
    return `${internal.replace(/\/$/, "")}/api`;
  }
  return API_BASE;
}

export async function publicApi<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`${resolvePublicApiBase()}${path}`, {
    method: options.method ?? "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    next: { revalidate: 60 },
  });
  const json = (await response.json().catch(() => null)) as {
    message?: string | string[];
    data?: T;
  } | null;
  if (!response.ok) {
    const message = json?.message;
    throw new Error(Array.isArray(message) ? message.join(", ") : message || "Request failed");
  }
  return (json?.data ?? json) as T;
}