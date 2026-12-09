"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
  LockOutlined as LockIcon,
  Shield as ShieldIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from "@mui/icons-material";
import {
  AuthApiError,
  loginAuthRequest,
  logoutAuthRequest,
} from "../../../lib/auth-api";
import { useAuthSession } from "../../../lib/use-auth-session";

export default function AdminLoginPage() {
  const router = useRouter();
  const auth = useAuthSession();

  const [email, setEmail] = useState("admin@udemy.com");
  const [matKhau, setMatKhau] = useState("Admin123456");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (auth.status === "signed-in" && auth.user?.role === "Admin") {
      router.replace("/admin/dashboard");
    }
  }, [auth.status, auth.user?.role, router]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const user = await loginAuthRequest(email, matKhau);
      if (user.role !== "Admin") {
        await logoutAuthRequest().catch(() => undefined);
        setErrorMessage(
          `Tài khoản ${user.email} có vai trò "${user.role}", không phải Admin.`,
        );
        setIsSubmitting(false);
        return;
      }

      router.replace("/admin/dashboard");
      router.refresh();
    } catch (error) {
      if (error instanceof AuthApiError && error.code === "INVALID_CREDENTIALS") {
        setErrorMessage("Email hoặc mật khẩu Admin không chính xác.");
      } else if (error instanceof AuthApiError && error.code === "ACCOUNT_INACTIVE") {
        setErrorMessage("Tài khoản Admin này đang bị khóa hoặc ngừng hoạt động.");
      } else if (error instanceof AuthApiError && error.code === "VALIDATION_ERROR") {
        setErrorMessage("Vui lòng nhập email và mật khẩu hợp lệ.");
      } else {
        setErrorMessage("Không thể kết nối máy chủ xác thực. Vui lòng thử lại.");
      }
      setIsSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        px: 2,
        py: 4,
        background:
          "radial-gradient(circle at top right, #2e186a 0%, #1c1d1f 55%, #111216 100%)",
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 440,
          p: { xs: 3, sm: 4 },
          borderRadius: 3,
          border: "1px solid rgba(255,255,255,0.08)",
          bgcolor: "#fff",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
        }}
      >
        <Stack spacing={2.5} component="form" onSubmit={handleSubmit}>
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography
              variant="h5"
              sx={{ fontWeight: 800, letterSpacing: -0.5, color: "#1c1d1f" }}
            >
              udemy
              <Box component="span" sx={{ color: "#a435f0" }}>
                .
              </Box>
            </Typography>
            <Chip
              icon={<ShieldIcon sx={{ fontSize: 15, color: "#fff !important" }} />}
              label="ADMIN PORTAL"
              size="small"
              sx={{
                bgcolor: "#5624d0",
                color: "#fff",
                fontWeight: 700,
                fontSize: 11,
              }}
            />
          </Stack>

          <Box>
            <Typography
              component="h1"
              variant="h5"
              sx={{ fontWeight: 800, color: "#1c1d1f" }}
            >
              Đăng nhập Quản trị viên
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Sử dụng tài khoản có quyền <strong>Admin</strong> để truy cập bảng điều khiển hệ thống.
            </Typography>
          </Box>

          {auth.status === "signed-in" && auth.user && auth.user.role !== "Admin" && (
            <Alert severity="info">
              Bạn đang đăng nhập với tài khoản{" "}
              <strong>{auth.user.email}</strong> ({auth.user.role}). Đăng nhập bên dưới để chuyển sang tài khoản Admin.
            </Alert>
          )}

          {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

          <TextField
            required
            fullWidth
            type="email"
            label="Email Admin"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <TextField
            required
            fullWidth
            type={showPassword ? "text" : "password"}
            label="Mật khẩu"
            autoComplete="current-password"
            value={matKhau}
            onChange={(e) => setMatKhau(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <LockIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? (
                        <VisibilityOffIcon fontSize="small" />
                      ) : (
                        <VisibilityIcon fontSize="small" />
                      )}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />

          <Button
            type="submit"
            fullWidth
            size="large"
            variant="contained"
            disabled={isSubmitting}
            sx={{
              py: 1.4,
              fontWeight: 700,
              textTransform: "none",
              fontSize: 15,
              bgcolor: "#5624d0",
              "&:hover": { bgcolor: "#401b9c" },
            }}
          >
            {isSubmitting ? (
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <CircularProgress size={18} color="inherit" />
                <span>Đang đăng nhập Admin...</span>
              </Stack>
            ) : (
              "Đăng nhập vào Admin Dashboard"
            )}
          </Button>

          <Button
            component={Link}
            href="/"
            variant="text"
            startIcon={<ArrowBackIcon fontSize="small" />}
            sx={{ textTransform: "none", color: "#475467", fontWeight: 600 }}
          >
            Quay lại trang chủ Udemy
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
