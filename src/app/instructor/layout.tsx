"use client";

import React, { useEffect } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import {
  Person as PersonIcon,
  School as SchoolIcon,
  BarChart as BarChartIcon,
  Home as HomeIcon,
  Logout as LogoutIcon,
} from "@mui/icons-material";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthSession } from "../../lib/use-auth-session";

const menuItems = [
  { text: "Hồ sơ", icon: <PersonIcon />, href: "/instructor/profile" },
  { text: "Khóa học", icon: <SchoolIcon />, href: "/instructor/courses" },
  { text: "Hiệu suất", icon: <BarChartIcon />, href: "/instructor/performance" },
];

export default function InstructorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, status, isLoggingOut, onLogout, onRetrySession } =
    useAuthSession();

  const isRegisterPage = pathname === "/instructor/register";

  useEffect(() => {
    if (isRegisterPage) {
      return;
    }
    if (status === "signed-in" && user?.role !== "GiangVien") {
      router.replace("/");
    }
  }, [isRegisterPage, router, status, user?.role]);

  if (isRegisterPage) {
    return (
      <Box sx={{ minHeight: "100vh", bgcolor: "#ffffff" }}>
        {children}
      </Box>
    );
  }

  if (status === "error") {
    return (
      <Box
        sx={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
        }}
      >
        <Stack spacing={2} sx={{ maxWidth: 420, width: "100%" }}>
          <Alert severity="error">
            Không thể xác thực phiên đăng nhập. Vui lòng thử lại hoặc đăng nhập lại.
          </Alert>
          <Stack direction="row" spacing={1.5}>
            <Button variant="contained" onClick={onRetrySession}>
              Thử lại
            </Button>
            <Button
              variant="outlined"
              component={Link}
              href="/login?redirect=/instructor/courses"
            >
              Đăng nhập
            </Button>
          </Stack>
        </Stack>
      </Box>
    );
  }

  if (status === "signed-out") {
    const returnPath = pathname.startsWith("/instructor/")
      ? pathname
      : "/instructor/courses";

    return (
      <Box
        sx={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
        }}
      >
        <Stack spacing={2} sx={{ maxWidth: 420, width: "100%" }}>
          <Alert severity="info">
            Vui lòng đăng nhập tài khoản giảng viên để tiếp tục.
          </Alert>
          <Stack direction="row" spacing={1.5}>
            <Button
              variant="contained"
              component={Link}
              href={`/login?redirect=${encodeURIComponent(returnPath)}`}
            >
              Đăng nhập
            </Button>
            <Button
              variant="outlined"
              component={Link}
              href="/instructor/register"
            >
              Đăng ký giảng viên
            </Button>
          </Stack>
        </Stack>
      </Box>
    );
  }

  if (status !== "signed-in" || !user || user.role !== "GiangVien") {
    return (
      <Box
        sx={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  const handleLogout = async () => {
    if (await onLogout()) {
      router.replace("/instructor/register");
    }
  };

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "#f7f9fa" }}>
      {/* Sidebar bên trái */}
      <Box
        component="nav"
        sx={{
          width: 260,
          bgcolor: "#1c1d1f",
          color: "#fff",
          flexShrink: 0,
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <Box>
          <Box sx={{ p: 3, display: "flex", alignItems: "center", gap: 1 }}>
            <Typography
              component={Link}
              href="/"
              variant="h6"
              sx={{
                fontWeight: "bold",
                letterSpacing: 1,
                color: "#fff",
                textDecoration: "none",
              }}
            >
              udemy<Box component="span" sx={{ color: "#a435f0" }}>.</Box>
            </Typography>
          </Box>

          <List sx={{ px: 2 }}>
            {menuItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <ListItemButton
                  key={item.text}
                  component={Link}
                  href={item.href}
                  selected={isActive}
                  sx={{
                    borderRadius: 1,
                    mb: 0.5,
                    color: "#fff",
                    bgcolor: isActive ? "rgba(255, 255, 255, 0.1)" : "transparent",
                    "&:hover": {
                      bgcolor: "rgba(255, 255, 255, 0.08)",
                    },
                    "&.Mui-selected": {
                      bgcolor: "rgba(255, 255, 255, 0.15)",
                      "&:hover": {
                        bgcolor: "rgba(255, 255, 255, 0.2)",
                      },
                    },
                  }}
                >
                  <ListItemIcon sx={{ color: "#fff", minWidth: 40 }}>
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText primary={item.text} />
                </ListItemButton>
              );
            })}
          </List>
        </Box>

        <Box sx={{ p: 2 }}>
          <Divider sx={{ borderColor: "rgba(255,255,255,0.12)", mb: 2 }} />
          <Typography variant="body2" sx={{ fontWeight: 700, px: 1 }}>
            {user.name}
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: "rgba(255,255,255,0.7)", px: 1, display: "block", mb: 1.5 }}
          >
            {user.email}
          </Typography>
          <List disablePadding>
            <ListItemButton
              component={Link}
              href="/"
              sx={{ borderRadius: 1, color: "#fff", mb: 0.5 }}
            >
              <ListItemIcon sx={{ color: "#fff", minWidth: 40 }}>
                <HomeIcon />
              </ListItemIcon>
              <ListItemText primary="Trang chủ học viên" />
            </ListItemButton>
            <ListItemButton
              onClick={handleLogout}
              disabled={isLoggingOut}
              sx={{ borderRadius: 1, color: "#fff" }}
            >
              <ListItemIcon sx={{ color: "#fff", minWidth: 40 }}>
                <LogoutIcon />
              </ListItemIcon>
              <ListItemText primary={isLoggingOut ? "Đang đăng xuất..." : "Đăng xuất"} />
            </ListItemButton>
          </List>
        </Box>
      </Box>

      {/* Nội dung chính bên phải */}
      <Box component="main" sx={{ flexGrow: 1, p: 3, overflowX: "auto" }}>
        {children}
      </Box>
    </Box>
  );
}
