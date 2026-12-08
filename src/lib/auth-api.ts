type RequestOptions = {
  method: "GET" | "POST";
  body?: unknown;
  token?: string;
};

const ACCESS_TOKEN_KEY = "access_token";
const AUTH_CHANGE_EVENT = "udemy-auth-change";

export class AuthApiError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
  ) {
    super(code);
    this.name = "AuthApiError";
  }
}

function apiUrl() {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001").replace(
    /\/+$/,
    "",
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readAccessToken() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

function saveAccessToken(token: string) {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

function clearAccessToken() {
  if (typeof window !== "undefined") {
    const hadToken = window.localStorage.getItem(ACCESS_TOKEN_KEY) !== null;
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    if (hadToken) {
      window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
    }
  }
}

export function subscribeToAuthChanges(onAuthChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ACCESS_TOKEN_KEY) {
      onAuthChange();
    }
  };

  window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function errorCodeFor(status: number, body: unknown) {
  if (status === 400) {
    return "VALIDATION_ERROR";
  }
  if (status === 401) {
    return "INVALID_CREDENTIALS";
  }
  if (status === 403) {
    return "ACCOUNT_INACTIVE";
  }
  if (status === 409) {
    return "EMAIL_ALREADY_REGISTERED";
  }
  if (isRecord(body) && typeof body.message === "string" && body.message) {
    return body.message;
  }

  return "AUTH_REQUEST_FAILED";
}

async function requestApi(path: string, options: RequestOptions) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${apiUrl()}${path}`, {
    method: options.method,
    headers,
    body:
      options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    if (response.ok) {
      throw new AuthApiError("AUTH_INVALID_RESPONSE", response.status);
    }
    responseBody = null;
  }

  if (!response.ok) {
    if (options.token && response.status === 401) {
      clearAccessToken();
    }
    throw new AuthApiError(errorCodeFor(response.status, responseBody), response.status);
  }

  return responseBody;
}

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: string;
};

function parseAuthUser(value: unknown): AuthUser {
  if (
    !isRecord(value) ||
    typeof value.maNguoiDung !== "number" ||
    !Number.isInteger(value.maNguoiDung) ||
    typeof value.hoTen !== "string" ||
    typeof value.email !== "string" ||
    typeof value.vaiTro !== "string"
  ) {
    throw new AuthApiError("AUTH_SESSION_INVALID_RESPONSE");
  }

  return {
    id: value.maNguoiDung,
    name: value.hoTen,
    email: value.email,
    role: value.vaiTro,
  };
}

export async function registerAuthRequest(input: {
  name: string;
  email: string;
  password: string;
}): Promise<void> {
  await requestApi("/auth/register", {
    method: "POST",
    body: {
      hoTen: input.name.trim(),
      email: input.email.trim(),
      matKhau: input.password,
    },
  });
}

export async function loginAuthRequest(
  email: string,
  password: string,
): Promise<AuthUser> {
  const body = await requestApi("/auth/login", {
    method: "POST",
    body: { email: email.trim(), matKhau: password },
  });

  if (
    !isRecord(body) ||
    typeof body.access_token !== "string" ||
    body.access_token.length === 0 ||
    !isRecord(body.user)
  ) {
    throw new AuthApiError("AUTH_SESSION_INVALID_RESPONSE");
  }

  const user = parseAuthUser(body.user);
  saveAccessToken(body.access_token);
  return user;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = readAccessToken();
  if (!token) {
    return null;
  }

  try {
    const body = await requestApi("/auth/me", { method: "GET", token });
    return parseAuthUser(body);
  } catch (error) {
    if (
      error instanceof AuthApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      clearAccessToken();
      return null;
    }
    throw error;
  }
}

export async function getAdminDashboard(): Promise<string> {
  const token = readAccessToken();
  if (!token) {
    throw new AuthApiError("INVALID_SESSION", 401);
  }

  const body = await requestApi("/admin/dashboard", {
    method: "GET",
    token,
  });
  if (!isRecord(body) || typeof body.message !== "string") {
    throw new AuthApiError("AUTH_INVALID_RESPONSE");
  }

  return body.message;
}

export async function logoutAuthRequest(): Promise<void> {
  const token = readAccessToken();
  if (!token) {
    clearAccessToken();
    return;
  }

  try {
    await requestApi("/auth/logout", { method: "POST", token });
    clearAccessToken();
  } catch (error) {
    if (error instanceof AuthApiError && error.status === 401) {
      clearAccessToken();
      return;
    }
    throw error;
  }
}
