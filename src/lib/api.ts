const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

type ApiRequestInit = RequestInit & {
  bodyJson?: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(status: number, message: string, payload: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export const buildApiUrl = (path: string): string => {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
};

export const apiRequest = async <T>(path: string, init: ApiRequestInit = {}): Promise<T> => {
  const headers = new Headers(init.headers);
  if (init.bodyJson !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(buildApiUrl(path), {
    ...init,
    headers,
    credentials: "include",
    body: init.bodyJson !== undefined ? JSON.stringify(init.bodyJson) : init.body
  });

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : `Request failed with ${response.status}`;
    throw new ApiError(response.status, message, payload);
  }

  return payload as T;
};
