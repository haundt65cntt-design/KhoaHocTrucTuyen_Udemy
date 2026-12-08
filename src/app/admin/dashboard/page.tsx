"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Stack,
  Typography,
} from "@mui/material";
import { useLanguage } from "../../../i18n/language-provider";
import {
  AuthApiError,
  getAdminDashboard,
  logoutAuthRequest,
} from "../../../lib/auth-api";

type DashboardStatus = "loading" | "success" | "forbidden" | "error";

export default function AdminDashboardPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [status, setStatus] = useState<DashboardStatus>("loading");
  const [message, setMessage] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  useEffect(() => {
    let isMounted = true;

    getAdminDashboard()
      .then((dashboardMessage) => {
        if (isMounted) {
          setMessage(dashboardMessage);
          setStatus("success");
        }
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return;
        }

        if (error instanceof AuthApiError && error.status === 401) {
          router.replace("/login");
          return;
        }

        setStatus(
          error instanceof AuthApiError && error.status === 403
            ? "forbidden"
            : "error",
        );
      });

    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setLogoutError(false);
    try {
      await logoutAuthRequest();
      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError(true);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          mb: 3,
        }}
      >
        <Typography component="h1" variant="h4">
          {t("adminDashboardTitle")}
        </Typography>
        <Stack direction="row" spacing={1.5}>
          <Button component={Link} href="/" variant="outlined">
            {t("backHome")}
          </Button>
          {(status === "success" || status === "forbidden") && (
            <Button
              variant="contained"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? t("authWorking") : t("logout")}
            </Button>
          )}
        </Stack>
      </Box>
      {logoutError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {t("authServerError")}
        </Alert>
      )}
      {status === "loading" && <CircularProgress aria-label={t("authChecking")} />}
      {status === "success" && <Alert severity="success">{message}</Alert>}
      {status === "forbidden" && (
        <Alert severity="error">{t("authForbidden")}</Alert>
      )}
      {status === "error" && (
        <Alert severity="error">{t("authServerError")}</Alert>
      )}
    </Container>
  );
}
