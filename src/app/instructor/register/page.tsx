"use client";

import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  Divider,
  FormControlLabel,
  Link as MuiLink,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AuthApiError,
  getCurrentUser,
  loginAuthRequest,
  registerAuthRequest,
} from "../../../lib/auth-api";
import { useAuthSession } from "../../../lib/use-auth-session";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import { becomeInstructor } from "../../../services/users-api";

export default function InstructorRegisterPage() {
  const router = useRouter();
  const auth = useAuthSession();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [receiveTips, setReceiveTips] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpgradingExisting, setIsUpgradingExisting] = useState(false);

  const messageForError = (error: unknown) => {
    if (error instanceof AuthApiError) {
      if (error.code === "EMAIL_ALREADY_REGISTERED") {
        return "Email này đã được đăng ký.";
      }
      if (error.code === "VALIDATION_ERROR") {
        return "Thông tin chưa hợp lệ. Hãy kiểm tra họ tên, email và mật khẩu (tối thiểu 8 ký tự).";
      }
    }
    return getFriendlyApiErrorMessage(
      error,
      "Máy chủ gặp sự cố. Vui lòng thử lại.",
    );
  };

  const handleUpgradeSignedInAccount = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    setIsUpgradingExisting(true);
    try {
      await becomeInstructor();
      await getCurrentUser().catch(() => null);
      setSuccessMsg(
        "Nâng cấp lên Giảng viên thành công! Đang chuyển tới khu vực giảng viên...",
      );
      router.push("/instructor/courses");
    } catch (error) {
      setErrorMsg(
        getFriendlyApiErrorMessage(
          error,
          "Không thể nâng cấp tài khoản hiện tại lên Giảng viên.",
        ),
      );
    } finally {
      setIsUpgradingExisting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (fullName.trim().length < 2 || !email.trim() || password.length < 8) {
      setErrorMsg(
        "Vui lòng nhập đầy đủ họ tên (tối thiểu 2 ký tự), email và mật khẩu (tối thiểu 8 ký tự).",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await registerAuthRequest({
        name: fullName,
        email,
        password,
      });
      await loginAuthRequest(email, password);
      await becomeInstructor();
      await getCurrentUser().catch(() => null);
      setPassword("");
      router.push("/instructor/courses");
    } catch (error) {
      setErrorMsg(messageForError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Container maxWidth="xs" sx={{ py: 6 }}>
      <Box sx={{ textAlign: "center", mb: 3 }}>
        <Typography
          variant="h4"
          sx={{ fontWeight: 800, color: "#1c1d1f", lineHeight: 1.25, mb: 1.5 }}
        >
          Trở thành Giảng viên Udemy
        </Typography>
        <Typography variant="body2" sx={{ color: "#2d2f31", lineHeight: 1.5 }}>
          Đăng ký hoặc nâng cấp tài khoản hiện tại để bắt đầu tạo khóa học và quản lý hồ sơ giảng viên của bạn.
        </Typography>
      </Box>

      {auth.status === "signed-in" && auth.user ? (
        <Paper
          variant="outlined"
          sx={{ p: 2.5, mb: 3, borderColor: "#d1d7dc", bgcolor: "#f7f9fa" }}
        >
          {auth.user.role === "GiangVien" ? (
            <Stack spacing={1.5}>
              <Typography variant="body2" sx={{ fontWeight: 700, color: "#1c1d1f" }}>
                Xin chào {auth.user.name}, bạn đã có quyền Giảng viên.
              </Typography>
              <Button
                variant="contained"
                component={Link}
                href="/instructor/courses"
                sx={{
                  bgcolor: "#5624d0",
                  "&:hover": { bgcolor: "#401b9c" },
                  textTransform: "none",
                  fontWeight: 700,
                }}
              >
                Vào trang Quản lý khóa học
              </Button>
            </Stack>
          ) : (
            <Stack spacing={1.5}>
              <Typography variant="body2" sx={{ color: "#1c1d1f" }}>
                Đang đăng nhập: <strong>{auth.user.name}</strong> ({auth.user.email})
              </Typography>
              <Button
                variant="contained"
                onClick={handleUpgradeSignedInAccount}
                disabled={isUpgradingExisting}
                sx={{
                  bgcolor: "#5624d0",
                  "&:hover": { bgcolor: "#401b9c" },
                  textTransform: "none",
                  fontWeight: 700,
                }}
              >
                {isUpgradingExisting
                  ? "Đang nâng cấp tài khoản..."
                  : "Nâng cấp tài khoản này lên Giảng viên"}
              </Button>
            </Stack>
          )}
        </Paper>
      ) : null}

      {errorMsg && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMsg}
        </Alert>
      )}
      {successMsg && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {successMsg}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit}>
        <Stack spacing={2}>
          <TextField
            label="Tên đầy đủ"
            fullWidth
            required
            slotProps={{ htmlInput: { minLength: 2, maxLength: 100 } }}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />

          <TextField
            label="Email"
            type="email"
            fullWidth
            required
            slotProps={{ htmlInput: { maxLength: 255 } }}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <TextField
            label="Mật khẩu"
            type="password"
            fullWidth
            required
            slotProps={{ htmlInput: { minLength: 8, maxLength: 72 } }}
            helperText="Tối thiểu 8 ký tự"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <FormControlLabel
            control={
              <Checkbox
                checked={receiveTips}
                onChange={(e) => setReceiveTips(e.target.checked)}
                sx={{
                  alignSelf: "flex-start",
                  pt: 0.2,
                  color: "#1c1d1f",
                  "&.Mui-checked": { color: "#6d28d2" },
                }}
              />
            }
            label={
              <Typography
                variant="caption"
                sx={{ color: "#2d2f31", fontSize: "0.8rem", lineHeight: 1.45 }}
              >
                Tôi muốn nhận email bí quyết giảng dạy, nội dung cập nhật đặc biệt và chương trình dành cho giảng viên.
              </Typography>
            }
            sx={{ alignItems: "flex-start", mx: 0 }}
          />

          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={isSubmitting}
            sx={{
              bgcolor: "#6d28d2",
              "&:hover": { bgcolor: "#5b21b6" },
              textTransform: "none",
              fontWeight: 700,
              fontSize: "1rem",
              py: 1.4,
              borderRadius: 1,
              boxShadow: "none",
            }}
          >
            {isSubmitting ? "Đang tạo tài khoản..." : "Đăng ký tài khoản giảng viên"}
          </Button>
        </Stack>
      </Box>

      <Divider sx={{ my: 3 }} />

      <Typography variant="body2" sx={{ textAlign: "center", color: "#2d2f31" }}>
        Bạn đã có tài khoản?{" "}
        <MuiLink
          component={Link}
          href="/login?redirect=/instructor/courses"
          sx={{
            color: "#5624d0",
            fontWeight: 700,
            textDecoration: "underline",
          }}
        >
          Đăng nhập
        </MuiLink>
      </Typography>
    </Container>
  );
}
