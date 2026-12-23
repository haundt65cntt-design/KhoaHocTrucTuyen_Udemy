import { apiRequest, ApiRequestError } from "../services/api";

type RequestOptions = {
  method: "GET" | "POST";
  body?: unknown;
  token?: string;
};

const ACCESS_TOKEN_KEY = "access_token";
const AUTH_USER_KEY = "auth_user";
const INSTRUCTOR_EMAILS_KEY = "udemy_instructor_emails";
const AUTH_CHANGE_EVENT = "udemy-auth-change";
export const ACCOUNT_CHANGE_EVENT = "udemy-account-change";

export class AuthApiError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
  ) {
    super(code);
    this.name = "AuthApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readLocalInstructorEmails(): string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(INSTRUCTOR_EMAILS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function isLocalInstructorEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return Boolean(normalized && readLocalInstructorEmails().includes(normalized));
}

function markLocalInstructorEmail(email: string) {
  if (typeof window === "undefined") {
    return;
  }
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const current = readLocalInstructorEmails();
  if (!current.includes(normalized)) {
    window.localStorage.setItem(
      INSTRUCTOR_EMAILS_KEY,
      JSON.stringify([...current, normalized]),
    );
  }
}

function readAccessToken() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

function saveCachedUser(user: AuthUser, notifyIfChanged = false) {
  if (typeof window !== "undefined") {
    const previousUser = readCachedUser();
    const changed =
      previousUser?.id !== user.id ||
      previousUser?.role !== user.role ||
      previousUser?.email !== user.email;
    window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    if (notifyIfChanged && changed) {
      window.dispatchEvent(new Event(ACCOUNT_CHANGE_EVENT));
    }
  }
}

function readCachedUser(): AuthUser | null {
  if (typeof window === "undefined" || !readAccessToken()) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(AUTH_USER_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      typeof parsed.id !== "number" ||
      typeof parsed.name !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.role !== "string"
    ) {
      return null;
    }
    return {
      id: parsed.id,
      name: parsed.name,
      email: parsed.email,
      role:
        parsed.role === "HocVien" && isLocalInstructorEmail(parsed.email)
          ? "GiangVien"
          : parsed.role,
    };
  } catch {
    return null;
  }
}

function saveAccessToken(token: string, user?: AuthUser) {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
    if (user) {
      saveCachedUser(user, true);
    }
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function syncCachedAuthSession(
  userPatch: Partial<AuthUser>,
  newToken?: string,
) {
  if (typeof window === "undefined") {
    return;
  }
  const current = readCachedUser();
  if (newToken) {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, newToken);
  }
  if (current) {
    const nextUser: AuthUser = {
      ...current,
      ...userPatch,
    };
    if (userPatch.role === "GiangVien") {
      markLocalInstructorEmail(nextUser.email);
    }
    saveCachedUser(nextUser, true);
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  } else if (newToken) {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

function clearAccessToken() {
  if (typeof window !== "undefined") {
    const hadToken = window.localStorage.getItem(ACCESS_TOKEN_KEY) !== null;
    const hadUser = window.localStorage.getItem(AUTH_USER_KEY) !== null;
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(AUTH_USER_KEY);
    if (hadToken || hadUser) {
      window.dispatchEvent(new Event(ACCOUNT_CHANGE_EVENT));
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
    const message = isRecord(body) ? body.message : undefined;
    const validationMessages = Array.isArray(message)
      ? message.filter((item): item is string => typeof item === "string")
      : typeof message === "string"
        ? [message]
        : [];
    if (
      validationMessages.some((item) =>
        /property\s+vaiTro\s+should not exist/i.test(item),
      )
    ) {
      return "INSTRUCTOR_ROLE_UNSUPPORTED";
    }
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
  try {
    return await apiRequest<unknown>(path, {
      method: options.method,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
    });
  } catch (error) {
    if (!(error instanceof ApiRequestError)) {
      throw error;
    }
    if (options.token && error.status === 401) {
      clearAccessToken();
    }
    throw new AuthApiError(
      errorCodeFor(error.status, error.data),
      error.status,
    );
  }
}

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: string;
};

export function getCachedAuthUserId(): number | null {
  return readCachedUser()?.id ?? null;
}

export type RegistrationRole = "HocVien" | "GiangVien";

export function getInstructorReturnPath(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  const returnPath = new URLSearchParams(window.location.search).get("redirect");
  return returnPath?.startsWith("/instructor/") ? returnPath : null;
}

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

  const role =
    value.vaiTro === "HocVien" && isLocalInstructorEmail(value.email)
      ? "GiangVien"
      : value.vaiTro;

  return {
    id: value.maNguoiDung,
    name: value.hoTen,
    email: value.email,
    role,
  };
}

export async function registerAuthRequest(input: {
  name: string;
  email: string;
  password: string;
  role?: RegistrationRole;
}): Promise<void> {
  const baseBody = {
    hoTen: input.name.trim(),
    email: input.email.trim(),
    matKhau: input.password,
  };

  if (input.role === "GiangVien") {
    try {
      await requestApi("/auth/register", {
        method: "POST",
        body: { ...baseBody, vaiTro: input.role },
      });
      markLocalInstructorEmail(baseBody.email);
      return;
    } catch (error) {
      if (
        !(
          error instanceof AuthApiError &&
          error.code === "INSTRUCTOR_ROLE_UNSUPPORTED"
        )
      ) {
        throw error;
      }

      await requestApi("/auth/register", {
        method: "POST",
        body: baseBody,
      });
      markLocalInstructorEmail(baseBody.email);
      return;
    }
  }

  await requestApi("/auth/register", {
    method: "POST",
    body: baseBody,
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
  saveAccessToken(body.access_token, user);
  return user;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = readAccessToken();
  if (!token) {
    return null;
  }

  try {
    const body = await requestApi("/auth/me", { method: "GET", token });
    const user = parseAuthUser(body);
    saveCachedUser(user, true);
    return user;
  } catch (error) {
    if (
      error instanceof AuthApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      clearAccessToken();
      return null;
    }
    const cachedUser = readCachedUser();
    if (cachedUser) {
      return cachedUser;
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

export type BackendUserRecord = {
  maNguoiDung: number;
  hoTen: string;
  email: string;
  anhDaiDien: string | null;
  trangThai: "HoatDong" | "NgungHoatDong" | "BiKhoa";
  vaiTro: "HocVien" | "GiangVien" | "Admin";
};

function isBackendUserRecord(value: unknown): value is BackendUserRecord {
  return (
    isRecord(value) &&
    typeof value.maNguoiDung === "number" &&
    typeof value.hoTen === "string" &&
    typeof value.email === "string" &&
    typeof value.vaiTro === "string" &&
    typeof value.trangThai === "string"
  );
}

export async function fetchBackendUsers(): Promise<BackendUserRecord[]> {
  const token = readAccessToken();
  if (!token) {
    return [];
  }

  const allItems: BackendUserRecord[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= 10) {
    const body = await requestApi(`/users?page=${page}&limit=100`, {
      method: "GET",
      token,
    });
    if (!isRecord(body) || !Array.isArray(body.items)) {
      break;
    }
    for (const item of body.items) {
      if (isBackendUserRecord(item)) {
        allItems.push(item);
      }
    }
    if (
      isRecord(body.pagination) &&
      typeof body.pagination.totalPages === "number"
    ) {
      totalPages = body.pagination.totalPages;
    } else {
      break;
    }
    page += 1;
  }

  return allItems;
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
