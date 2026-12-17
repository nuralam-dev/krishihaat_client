import "server-only";

type ResponseSchema<T> = {
  parse: (value: unknown) => T;
};

export class ApiError extends Error {
  constructor(public readonly status: number) {
    super(`API request failed with status ${status}.`);
    this.name = "ApiError";
  }
}

export async function fetchApi<T>(
  path: `/${string}`,
  schema: ResponseSchema<T>,
): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim()
    || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);
  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured.");
  }

  const base = new URL(baseUrl);
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) {
    throw new Error("Invalid API origin.");
  }

  const url = new URL(path, base);
  if (url.origin !== base.origin) {
    throw new Error("API requests must use the configured origin.");
  }

  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });

  if (!response.ok) {
    throw new ApiError(response.status);
  }

  const body: unknown = await response.json();
  return schema.parse(body);
}
