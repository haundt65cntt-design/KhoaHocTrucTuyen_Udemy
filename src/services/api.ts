export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"
).replace(/\/+$/, "");
export const VOD_API_URL = (
  process.env.NEXT_PUBLIC_VOD_API_URL || API_URL
).replace(/\/+$/, "");

export function resolveRuntimeApiBaseUrl(defaultUrl: string = API_URL): string {
  if (typeof window !== "undefined") {
    return "/backend-proxy";
  }
  return defaultUrl;
}
const ACCESS_TOKEN_KEY = "access_token";
const AUTH_USER_KEY = "auth_user";
const AUTH_CHANGE_EVENT = "udemy-auth-change";
const ACCOUNT_CHANGE_EVENT = "udemy-account-change";

export function getAccessToken(): string | null {
  return typeof window !== "undefined"
    ? window.localStorage.getItem(ACCESS_TOKEN_KEY)
    : null;
}

export function clearStoredAuthSession(): void {
  if (typeof window === "undefined") {
    return;
  }
  const hadToken = window.localStorage.getItem(ACCESS_TOKEN_KEY) !== null;
  const hadUser = window.localStorage.getItem(AUTH_USER_KEY) !== null;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(AUTH_USER_KEY);
  if (hadToken || hadUser) {
    window.dispatchEvent(new Event(ACCOUNT_CHANGE_EVENT));
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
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
    return message.filter((item): item is string => typeof item === "string").join("; ");
  }
  if (typeof message === "string" && message) {
    return message;
  }

  return "Lỗi kết nối API";
}

export function getFriendlyApiErrorMessage(
  error: unknown,
  fallback = "Đã xảy ra lỗi khi kết nối máy chủ.",
): string {
  if (error instanceof ApiRequestError) {
    const serverMsg =
      error.message && error.message !== "Lỗi kết nối API" ? error.message : "";
    switch (error.status) {
      case 400:
        return serverMsg
          ? `Dữ liệu không hợp lệ: ${serverMsg}`
          : "Dữ liệu gửi lên không hợp lệ. Vui lòng kiểm tra lại.";
      case 401:
        return "Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.";
      case 403:
        return serverMsg || "Bạn không có quyền thực hiện thao tác này.";
      case 404:
        return serverMsg || "Không tìm thấy dữ liệu yêu cầu trên máy chủ.";
      case 409:
        return serverMsg || "Dữ liệu đã tồn tại hoặc bị xung đột.";
      default:
        if (error.status >= 500) {
          return serverMsg || "Máy chủ đang gặp sự cố. Vui lòng thử lại sau.";
        }
        return serverMsg || fallback;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  baseUrl: string = API_URL,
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
  const effectiveBaseUrl = resolveRuntimeApiBaseUrl(baseUrl);
  const response = await fetch(`${effectiveBaseUrl}${path}`, {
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
    const isAuthEntryEndpoint =
      path.startsWith("/auth/login") || path.startsWith("/auth/register");
    if (response.status === 401 && token && !isAuthEntryEndpoint) {
      clearStoredAuthSession();
    }
    throw new ApiRequestError(
      getErrorMessage(data),
      response.status,
      data,
    );
  }

  return data as T;
}
