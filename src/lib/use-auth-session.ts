"use client";

import { useCallback, useEffect, useState } from "react";
import {
  type AuthUser,
  getCurrentUser,
  logoutAuthRequest,
  subscribeToAuthChanges,
} from "./auth-api";

export type AuthStatus = "loading" | "signed-in" | "signed-out" | "error";

export type AuthSessionState = {
  user: AuthUser | null;
  status: AuthStatus;
  error: "session" | "logout" | null;
  isLoggingOut: boolean;
  onLogout: () => Promise<boolean>;
  onRetrySession: () => void;
};

export function useAuthSession(): AuthSessionState {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [error, setError] = useState<"session" | "logout" | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const refreshSession = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setStatus(currentUser ? "signed-in" : "signed-out");
    } catch {
      setUser(null);
      setStatus("error");
      setError("session");
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadSession = () => {
      getCurrentUser()
        .then((currentUser) => {
          if (!isMounted) {
            return;
          }
          setUser(currentUser);
          setStatus(currentUser ? "signed-in" : "signed-out");
          setError(null);
        })
        .catch(() => {
          if (!isMounted) {
            return;
          }
          setUser(null);
          setStatus("error");
          setError("session");
        });
    };

    loadSession();
    const unsubscribe = subscribeToAuthChanges(loadSession);

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const handleLogout = useCallback(async (): Promise<boolean> => {
    setIsLoggingOut(true);
    setError(null);
    try {
      await logoutAuthRequest();
      setUser(null);
      setStatus("signed-out");
      return true;
    } catch {
      setError("logout");
      return false;
    } finally {
      setIsLoggingOut(false);
    }
  }, []);

  return {
    user,
    status,
    error,
    isLoggingOut,
    onLogout: handleLogout,
    onRetrySession: () => {
      void refreshSession();
    },
  };
}
