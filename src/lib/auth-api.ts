type AuthEndpoint =
  | "login"
  | "register/request-code"
  | "register/verify-code";

type AuthPayload = {
  email: string;
  password?: string;
  name?: string;
  code?: string;
};

export class AuthApiError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "AuthApiError";
  }
}

export async function submitAuthRequest(
  endpoint: AuthEndpoint,
  payload: AuthPayload,
): Promise<void> {
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001")
    .replace(/\/$/, "");
  const response = await fetch(`${apiUrl}/api/auth/${endpoint}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const responseBody: unknown = await response.json();

  if (!response.ok) {
    const code =
      typeof responseBody === "object" &&
      responseBody !== null &&
      "message" in responseBody &&
      typeof responseBody.message === "string"
        ? responseBody.message
        : "AUTH_REQUEST_FAILED";

    throw new AuthApiError(code);
  }
}

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  roleId: number;
};

function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return (
    "id" in value &&
    typeof value.id === "number" &&
    "name" in value &&
    typeof value.name === "string" &&
    "email" in value &&
    typeof value.email === "string" &&
    "roleId" in value &&
    typeof value.roleId === "number"
  );
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001")
    .replace(/\/$/, "");

  const response = await fetch(`${apiUrl}/api/auth/me`, {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new AuthApiError("AUTH_SESSION_REQUEST_FAILED");
  }

  const body: unknown = await response.json();
  if (
    typeof body !== "object" ||
    body === null ||
    !("user" in body) ||
    !isAuthUser(body.user)
  ) {
    throw new AuthApiError("AUTH_SESSION_INVALID_RESPONSE");
  }

  return body.user;
}

export async function logoutAuthRequest(): Promise<void> {
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001")
    .replace(/\/$/, "");

  const response = await fetch(`${apiUrl}/api/auth/logout`, {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    throw new AuthApiError("AUTH_LOGOUT_FAILED");
  }
}
