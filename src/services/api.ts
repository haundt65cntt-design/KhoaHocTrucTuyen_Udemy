export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"
).replace(/\/+$/, "");
const ACCESS_TOKEN_KEY = "access_token";

export function getAccessToken(): string | null {
  return typeof window !== "undefined"
    ? window.localStorage.getItem(ACCESS_TOKEN_KEY)
    : null;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly data: unknown,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function getErrorMessage(data: unknown): string {
  if (typeof data !== "object" || data === null || !("message" in data)) {
    return "Lỗi kết nối API";
  }

  const message = data.message;
  if (Array.isArray(message) && typeof message[0] === "string") {
    return message[0];
  }
  if (typeof message === "string" && message) {
    return message;
  }

  return "Lỗi kết nối API";
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  if (!headers.has("Content-Type") && !isFormData) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  let data: unknown;
  try {
    data = response.status === 204 ? undefined : await response.json();
  } catch {
    if (response.ok) {
      throw new Error("API trả về dữ liệu không hợp lệ.");
    }
    data = null;
  }

  if (!response.ok) {
    throw new ApiRequestError(
      getErrorMessage(data),
      response.status,
      data,
    );
  }

  return data as T;
}
