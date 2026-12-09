"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Alert,
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Assessment as ReportsIcon,
  Category as CategoriesIcon,
  CurrencyExchange as RefundsIcon,
  Dashboard as DashboardIcon,
  Home as HomeIcon,
  LocalOffer as CouponsIcon,
  Logout as LogoutIcon,
  Menu as MenuIcon,
  People as UsersIcon,
  Percent as SettingsIcon,
  RateReview as ReviewsIcon,
  ReceiptLong as OrdersIcon,
  RestartAlt as ResetIcon,
  School as CoursesIcon,
  Shield as ShieldIcon,
} from "@mui/icons-material";
import { useLanguage } from "../i18n/language-provider";
import { mergeOrdersWithStudentStore } from "../lib/admin-helpers";
import { resetAdminDemoStore } from "../lib/admin-store";
import { AuthApiError, getAdminDashboard } from "../lib/auth-api";
import { useAdminStore } from "../lib/use-admin-store";
import { useAuthSession } from "../lib/use-auth-session";
import { useStudentStore } from "../lib/use-student-store";

const DRAWER_WIDTH = 268;

type NavItem = {
  label: string;
  href: string;
  icon: React.ReactNode;
  badgeKey?: "pendingCourses" | "pendingOrders" | "pendingRefunds";
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Tổng quan",
    items: [
      { label: "Dashboard Admin", href: "/admin/dashboard", icon: <DashboardIcon /> },
      { label: "Báo cáo thống kê", href: "/admin/reports", icon: <ReportsIcon /> },
    ],
  },
  {
    title: "Quản lý nội dung",
    items: [
      { label: "Quản lý người dùng", href: "/admin/users", icon: <UsersIcon /> },
      { label: "Quản lý danh mục", href: "/admin/categories", icon: <CategoriesIcon /> },
      {
        label: "Duyệt khóa học",
        href: "/admin/courses",
        icon: <CoursesIcon />,
        badgeKey: "pendingCourses",
      },
      { label: "Quản lý đánh giá", href: "/admin/reviews", icon: <ReviewsIcon /> },
    ],
  },
  {
    title: "Tài chính & Vận hành",
    items: [
      {
        label: "Quản lý đơn hàng",
        href: "/admin/orders",
        icon: <OrdersIcon />,
        badgeKey: "pendingOrders",
      },
      { label: "Mã giảm giá", href: "/admin/coupons", icon: <CouponsIcon /> },
      {
        label: "Quản lý hoàn tiền",
        href: "/admin/refunds",
        icon: <RefundsIcon />,
        badgeKey: "pendingRefunds",
      },
      { label: "Cấu hình hoa hồng", href: "/admin/settings", icon: <SettingsIcon /> },
    ],
  },
];

type AdminShellContextValue = {
  backendMessage: string | null;
  adminEmail: string;
};

const AdminShellContext = createContext<AdminShellContextValue>({
  backendMessage: null,
  adminEmail: "admin@udemy-demo.vn",
});

export function useAdminShellContext() {
  return useContext(AdminShellContext);
}

type BackendCheckState = "idle" | "checking" | "verified" | "forbidden" | "error";

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const auth = useAuthSession();
  const { store } = useAdminStore();
  const { store: studentStore } = useStudentStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [backendState, setBackendState] = useState<BackendCheckState>("idle");
  const [backendMessage, setBackendMessage] = useState<string | null>(null);

  const isLoginRoute = pathname === "/admin/login";

  useEffect(() => {
    if (!isLoginRoute && auth.status === "signed-out") {
      router.replace("/admin/login");
    }
  }, [auth.status, isLoginRoute, router]);

  useEffect(() => {
    if (isLoginRoute || auth.status !== "signed-in") {
      return;
    }
    if (auth.user?.role !== "Admin") {
      return;
    }

    let isMounted = true;
    getAdminDashboard()
      .then((message) => {
        if (!isMounted) return;
        setBackendMessage(message);
        setBackendState("verified");
      })
      .catch((error: unknown) => {
        if (!isMounted) return;
        if (error instanceof AuthApiError && error.status === 401) {
          router.replace("/admin/login");
          return;
        }
        if (error instanceof AuthApiError && error.status === 403) {
          setBackendState("forbidden");
          return;
        }
        setBackendState("error");
      });

    return () => {
      isMounted = false;
    };
  }, [auth.status, auth.user?.role, isLoginRoute, router]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  const handleLogoutClick = async () => {
    const ok = await auth.onLogout();
    if (ok) {
      router.replace("/login");
      router.refresh();
    }
  };

  if (auth.status === "loading" || auth.status === "signed-out") {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          bgcolor: "#f6f7f9",
        }}
      >
        <Stack spacing={2} sx={{ alignItems: "center" }}>
          <CircularProgress sx={{ color: "#5624d0" }} aria-label={t("authChecking")} />
          <Typography variant="body2" color="text.secondary">
            {t("authChecking")}
          </Typography>
        </Stack>
      </Box>
    );
  }

  if (auth.status === "error") {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={auth.onRetrySession}>
              {t("authRetry")}
            </Button>
          }
          sx={{ mb: 2 }}
        >
          {t("authServerError")}
        </Alert>
        <Button component={Link} href="/" variant="outlined">
          {t("backHome")}
        </Button>
      </Container>
    );
  }

  if (auth.user?.role !== "Admin" || backendState === "forbidden") {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Alert severity="error" sx={{ mb: 3 }}>
          {t("authForbidden")}
        </Alert>
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
          <Button
            component={Link}
            href="/admin/login"
            variant="contained"
            sx={{ bgcolor: "#5624d0", "&:hover": { bgcolor: "#401b9c" } }}
          >
            Đăng nhập tài khoản Admin
          </Button>
          <Button component={Link} href="/" variant="outlined">
            {t("backHome")}
          </Button>
          <Button
            variant="outlined"
            color="inherit"
            onClick={handleLogoutClick}
            disabled={auth.isLoggingOut}
          >
            {auth.isLoggingOut ? t("authWorking") : t("logout")}
          </Button>
        </Stack>
      </Container>
    );
  }

  const pendingCoursesCount =
    store?.courses.filter((c) => c.trangThai === "ChoDuyet").length ?? 0;
  const pendingOrdersCount = store
    ? mergeOrdersWithStudentStore(store.orders, studentStore).filter(
        (o) => o.trangThai === "ChoThanhToan",
      ).length
    : 0;
  const pendingRefundsCount =
    store?.refunds.filter((r) => r.trangThai === "ChoDuyet").length ?? 0;

  const badgeCounts = {
    pendingCourses: pendingCoursesCount,
    pendingOrders: pendingOrdersCount,
    pendingRefunds: pendingRefundsCount,
  };

  const activeNavItem = NAV_GROUPS.flatMap((group) => group.items).find(
    (item) => pathname === item.href || pathname?.startsWith(`${item.href}/`),
  );

  const drawerContent = (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "#1c1d1f",
        color: "#f7f9fa",
      }}
    >
      <Box
        sx={{
          px: 2.5,
          py: 2.25,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <Box
          component={Link}
          href="/admin/dashboard"
          sx={{ display: "flex", alignItems: "center", gap: 1.25 }}
        >
          <Typography
            variant="h5"
            sx={{ fontWeight: 800, letterSpacing: -0.5, color: "#fff" }}
          >
            udemy
            <Box component="span" sx={{ color: "#a435f0" }}>
              .
            </Box>
          </Typography>
          <Chip
            icon={<ShieldIcon sx={{ fontSize: 14, color: "#fff !important" }} />}
            label="ADMIN"
            size="small"
            sx={{
              height: 22,
              fontSize: 11,
              fontWeight: 700,
              bgcolor: "#5624d0",
              color: "#fff",
            }}
          />
        </Box>
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", py: 1.5, px: 1.5 }}>
        {NAV_GROUPS.map((group) => (
          <Box key={group.title} sx={{ mb: 2 }}>
            <Typography
              variant="caption"
              sx={{
                px: 1.5,
                py: 0.75,
                display: "block",
                color: "#9da3a8",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: 0.8,
                fontSize: 11,
              }}
            >
              {group.title}
            </Typography>
            <List disablePadding>
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname?.startsWith(`${item.href}/`);
                const badgeValue = item.badgeKey
                  ? badgeCounts[item.badgeKey]
                  : 0;
                return (
                  <ListItemButton
                    key={item.href}
                    component={Link}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    selected={isActive}
                    sx={{
                      borderRadius: 1.5,
                      mb: 0.5,
                      py: 1,
                      px: 1.5,
                      color: isActive ? "#fff" : "#d1d7dc",
                      bgcolor: isActive ? "#5624d0" : "transparent",
                      "&:hover": {
                        bgcolor: isActive
                          ? "#4a1fb8"
                          : "rgba(255,255,255,0.08)",
                      },
                      "&.Mui-selected": {
                        bgcolor: "#5624d0",
                        "&:hover": {
                          bgcolor: "#4a1fb8",
                        },
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 36,
                        color: isActive ? "#fff" : "#a4b0be",
                      }}
                    >
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={item.label}
                      slotProps={{
                        primary: {
                          sx: {
                            fontSize: 13.5,
                            fontWeight: isActive ? 700 : 500,
                          },
                        },
                      }}
                    />
                    {badgeValue > 0 && (
                      <Chip
                        label={badgeValue}
                        size="small"
                        sx={{
                          height: 20,
                          minWidth: 24,
                          fontSize: 11,
                          fontWeight: 700,
                          bgcolor: isActive ? "#fff" : "#f59e0b",
                          color: "#1c1d1f",
                        }}
                      />
                    )}
                  </ListItemButton>
                );
              })}
            </List>
          </Box>
        ))}
      </Box>

      <Divider sx={{ borderColor: "rgba(255,255,255,0.08)" }} />
      <Box sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
          <Avatar
            sx={{
              width: 36,
              height: 36,
              bgcolor: "#a435f0",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {auth.user.name.charAt(0).toUpperCase()}
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="body2"
              noWrap
              sx={{ fontWeight: 700, color: "#fff" }}
            >
              {auth.user.name}
            </Typography>
            <Typography
              variant="caption"
              noWrap
              sx={{ display: "block", color: "#9da3a8" }}
            >
              {auth.user.email}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <AdminShellContext.Provider
      value={{
        backendMessage:
          backendState === "verified" ? backendMessage : null,
        adminEmail: auth.user.email,
      }}
    >
      <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "#f6f7f9" }}>
        <Box
          component="nav"
          aria-label="Menu quản trị"
          sx={{
            width: { md: DRAWER_WIDTH },
            flexShrink: { md: 0 },
          }}
        >
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              display: { xs: "block", md: "none" },
              "& .MuiDrawer-paper": {
                width: DRAWER_WIDTH,
                boxSizing: "border-box",
                borderRight: 0,
              },
            }}
          >
            {drawerContent}
          </Drawer>
          <Drawer
            variant="permanent"
            open
            sx={{
              display: { xs: "none", md: "block" },
              "& .MuiDrawer-paper": {
                width: DRAWER_WIDTH,
                boxSizing: "border-box",
                borderRight: 0,
              },
            }}
          >
            {drawerContent}
          </Drawer>
        </Box>

        <Box
          sx={{
            flexGrow: 1,
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
          }}
        >
          <AppBar
            position="sticky"
            elevation={0}
            sx={{
              bgcolor: "#fff",
              color: "#1c1d1f",
              borderBottom: "1px solid #e4e7ec",
            }}
          >
            <Toolbar sx={{ gap: 1.5, minHeight: 64 }}>
              <IconButton
                color="inherit"
                edge="start"
                aria-label="Mở menu quản trị"
                onClick={() => setMobileOpen(true)}
                sx={{ display: { md: "none" } }}
              >
                <MenuIcon />
              </IconButton>

              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography
                  variant="subtitle1"
                  noWrap
                  sx={{ fontWeight: 700, color: "#1c1d1f" }}
                >
                  {activeNavItem?.label ?? "Khu vực Quản trị"}
                </Typography>
              </Box>

              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Tooltip title="Khôi phục dữ liệu mẫu Admin">
                  <IconButton
                    size="small"
                    aria-label="Khôi phục dữ liệu mẫu"
                    onClick={() => setResetDialogOpen(true)}
                    sx={{ border: "1px solid #d1d7dc", borderRadius: 1.5 }}
                  >
                    <ResetIcon fontSize="small" />
                  </IconButton>
                </Tooltip>

                <Tooltip title="Chờ xử lý (Khóa học & Hoàn tiền)">
                  <Badge
                    badgeContent={
                      pendingCoursesCount +
                      pendingOrdersCount +
                      pendingRefundsCount
                    }
                    color="warning"
                  >
                    <Button
                      component={Link}
                      href="/admin/courses"
                      size="small"
                      variant="outlined"
                      sx={{
                        display: { xs: "none", sm: "inline-flex" },
                        textTransform: "none",
                        borderColor: "#d1d7dc",
                        color: "#1c1d1f",
                        fontWeight: 600,
                      }}
                    >
                      Hàng chờ duyệt
                    </Button>
                  </Badge>
                </Tooltip>

                <Button
                  component={Link}
                  href="/"
                  size="small"
                  variant="outlined"
                  startIcon={<HomeIcon fontSize="small" />}
                  sx={{
                    textTransform: "none",
                    borderColor: "#d1d7dc",
                    color: "#1c1d1f",
                    fontWeight: 600,
                  }}
                >
                  Trang chủ
                </Button>

                <Button
                  size="small"
                  variant="contained"
                  startIcon={<LogoutIcon fontSize="small" />}
                  onClick={handleLogoutClick}
                  disabled={auth.isLoggingOut}
                  sx={{
                    textTransform: "none",
                    fontWeight: 600,
                    bgcolor: "#1c1d1f",
                    "&:hover": { bgcolor: "#323539" },
                  }}
                >
                  {auth.isLoggingOut ? t("authWorking") : t("logout")}
                </Button>
              </Stack>
            </Toolbar>
          </AppBar>

          <Box
            component="main"
            sx={{
              flexGrow: 1,
              p: { xs: 2, sm: 3, lg: 3.5 },
              maxWidth: 1440,
              width: "100%",
              mx: "auto",
            }}
          >
            {backendState === "error" && (
              <Alert severity="warning" sx={{ mb: 2.5 }}>
                Không thể kết nối endpoint `/admin/dashboard` từ máy chủ API, đang hiển thị dữ liệu quản trị cục bộ.
              </Alert>
            )}
            {children}
          </Box>
        </Box>
      </Box>

      <Dialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Khôi phục dữ liệu mẫu Admin?
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Thao tác này sẽ đưa toàn bộ người dùng, danh mục, khóa học, đơn hàng, mã giảm giá, hoàn tiền, đánh giá và cấu hình hoa hồng trong trình duyệt về trạng thái mẫu ban đầu.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setResetDialogOpen(false)}>Hủy</Button>
          <Button
            variant="contained"
            color="warning"
            onClick={() => {
              resetAdminDemoStore();
              setResetDialogOpen(false);
            }}
          >
            Khôi phục ngay
          </Button>
        </DialogActions>
      </Dialog>
    </AdminShellContext.Provider>
  );
}
