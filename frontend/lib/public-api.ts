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

const SERVER_FETCH_MS = Number(process.env.PUBLIC_API_TIMEOUT_MS) || 8_000;

export async function publicApi<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const isServer = typeof window === "undefined";
  const controller = isServer ? new AbortController() : null;
  const timer =
    controller != null
      ? setTimeout(() => controller.abort(), SERVER_FETCH_MS)
      : null;

  let response: Response;
  try {
    response = await fetch(`${resolvePublicApiBase()}${path}`, {
      method: options.method ?? "GET",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      next: { revalidate: 60 },
      signal: controller?.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Request timed out");
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }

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