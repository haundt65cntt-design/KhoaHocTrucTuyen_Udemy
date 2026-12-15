"use client";

import React, {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Alert,
  AppBar,
  Avatar,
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
  RateReview as ReviewsIcon,
  ReceiptLong as OrdersIcon,
  RestartAlt as ResetIcon,
  Shield as ShieldIcon,
} from "@mui/icons-material";
import { useLanguage } from "../../i18n/language-provider";
import { AdminShellContext } from "../../lib/admin-context";
import { computeUnifiedPlatformMetrics } from "../../lib/admin-helpers";
import {
  resetAdminDemoStore,
  syncBackendUsersToAdminStore,
} from "../../lib/admin-store";
import {
  AuthApiError,
  fetchBackendUsers,
  getAdminDashboard,
} from "../../lib/auth-api";
import { useAdminStore } from "../../lib/use-admin-store";
import { useAuthSession } from "../../lib/use-auth-session";
import { useStudentStore } from "../../lib/use-student-store";

const DRAWER_WIDTH = 256;

type NavItem = {
  label: string;
  href: string;
  icon: React.ReactNode;
  badgeKey?: "pendingOrders" | "pendingRefunds";
};

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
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
    ],
  },
];

type BackendCheckState = "idle" | "verified" | "forbidden" | "error";

const noopSubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isClient = useIsClient();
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
    if (isLoginRoute || auth.status !== "signed-in" || auth.user?.role !== "Admin") {
      return;
    }

    let isMounted = true;
    const syncDashboardAndUsers = () => {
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
          setBackendState(
            error instanceof AuthApiError && error.status === 403
              ? "forbidden"
              : "error",
          );
        });

      fetchBackendUsers()
        .then((users) => {
          if (isMounted && users.length > 0) {
            syncBackendUsersToAdminStore(users);
          }
        })
        .catch(() => {
          // Keep existing local users if /users fails
        });
    };

    syncDashboardAndUsers();
    const handleFocus = () => {
      syncDashboardAndUsers();
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      isMounted = false;
      window.removeEventListener("focus", handleFocus);
    };
  }, [auth.status, auth.user?.role, isLoginRoute, router]);

  const badgeCounts = useMemo(() => {
    if (!store) {
      return { pendingOrders: 0, pendingRefunds: 0 };
    }
    const metrics = computeUnifiedPlatformMetrics(store, studentStore);
    return {
      pendingOrders: metrics.pendingQueue.pendingOrders,
      pendingRefunds: metrics.pendingQueue.pendingRefunds,
    };
  }, [store, studentStore]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    if (await auth.onLogout()) {
      router.replace("/login");
      router.refresh();
    }
  };

  if (!isClient) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f6f7f9",
          color: "#6a6f73",
          fontSize: 14,
        }}
      >
        {t("authChecking")}
      </div>
    );
  }

  if (auth.status === "loading" || auth.status === "signed-out") {
    return (
      <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", bgcolor: "#f6f7f9" }}>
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
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={auth.onRetrySession}>
              {t("authRetry")}
            </Button>
          }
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
            onClick={handleLogout}
            disabled={auth.isLoggingOut}
          >
            {auth.isLoggingOut ? t("authWorking") : t("logout")}
          </Button>
        </Stack>
      </Container>
    );
  }

  const activeNav = NAV_GROUPS.flatMap((group) => group.items).find(
    (item) => pathname === item.href || pathname?.startsWith(`${item.href}/`),
  );

  const sidebarContent = (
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
          py: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <Box
          component={Link}
          href="/admin/dashboard"
          sx={{ display: "flex", alignItems: "center", gap: 1 }}
        >
          <Typography variant="h6" sx={{ fontWeight: 800, color: "#fff" }}>
            udemy
            <Box component="span" sx={{ color: "#a435f0" }}>
              .
            </Box>
          </Typography>
          <Chip
            icon={<ShieldIcon sx={{ fontSize: 13, color: "#fff !important" }} />}
            label="ADMIN"
            size="small"
            sx={{ height: 20, fontSize: 10, fontWeight: 700, bgcolor: "#5624d0", color: "#fff" }}
          />
        </Box>
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", p: 1.5 }}>
        {NAV_GROUPS.map((group) => (
          <Box key={group.title} sx={{ mb: 1.75 }}>
            <Typography
              variant="caption"
              sx={{
                px: 1.5,
                py: 0.5,
                display: "block",
                color: "#9da3a8",
                fontWeight: 700,
                textTransform: "uppercase",
                fontSize: 10.5,
                letterSpacing: 0.6,
              }}
            >
              {group.title}
            </Typography>
            <List disablePadding>
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href || pathname?.startsWith(`${item.href}/`);
                const badgeValue = item.badgeKey ? badgeCounts[item.badgeKey] : 0;
                return (
                  <ListItemButton
                    key={item.href}
                    component={Link}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    selected={isActive}
                    sx={{
                      borderRadius: 1.5,
                      mb: 0.25,
                      py: 0.85,
                      px: 1.5,
                      color: isActive ? "#fff" : "#d1d7dc",
                      "&.Mui-selected": {
                        bgcolor: "#5624d0",
                        "&:hover": { bgcolor: "#4a1fb8" },
                      },
                      "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 34, color: isActive ? "#fff" : "#9da3a8" }}>
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={item.label}
                      slotProps={{
                        primary: {
                          sx: { fontSize: 13.5, fontWeight: isActive ? 700 : 500 },
                        },
                      }}
                    />
                    {badgeValue > 0 && (
                      <Chip
                        label={badgeValue}
                        size="small"
                        sx={{
                          height: 20,
                          minWidth: 22,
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
          <Avatar sx={{ width: 34, height: 34, bgcolor: "#a435f0", fontSize: 13, fontWeight: 700 }}>
            {auth.user.name.charAt(0).toUpperCase()}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 700, color: "#fff" }}>
              {auth.user.name}
            </Typography>
            <Typography variant="caption" noWrap sx={{ display: "block", color: "#9da3a8" }}>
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
        backendMessage: backendState === "verified" ? backendMessage : null,
        adminEmail: auth.user.email,
      }}
    >
      <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "#f6f7f9" }}>
        <Box component="nav" aria-label="Menu quản trị" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              display: { xs: "block", md: "none" },
              "& .MuiDrawer-paper": { width: DRAWER_WIDTH, borderRight: 0 },
            }}
          >
            {sidebarContent}
          </Drawer>
          <Drawer
            variant="permanent"
            open
            sx={{
              display: { xs: "none", md: "block" },
              "& .MuiDrawer-paper": { width: DRAWER_WIDTH, borderRight: 0 },
            }}
          >
            {sidebarContent}
          </Drawer>
        </Box>

        <Box sx={{ flexGrow: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <AppBar
            position="sticky"
            elevation={0}
            sx={{ bgcolor: "#fff", color: "#1c1d1f", borderBottom: "1px solid #e4e7ec" }}
          >
            <Toolbar sx={{ gap: 1.5, minHeight: 60 }}>
              <IconButton
                color="inherit"
                edge="start"
                aria-label="Mở menu quản trị"
                onClick={() => setMobileOpen(true)}
                sx={{ display: { md: "none" } }}
              >
                <MenuIcon />
              </IconButton>

              <Typography variant="subtitle1" noWrap sx={{ flexGrow: 1, fontWeight: 700 }}>
                {activeNav?.label ?? "Khu vực Quản trị"}
              </Typography>

              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Tooltip title="Khôi phục dữ liệu mẫu">
                  <IconButton
                    size="small"
                    aria-label="Khôi phục dữ liệu mẫu"
                    onClick={() => setResetDialogOpen(true)}
                    sx={{ border: "1px solid #d1d7dc", borderRadius: 1.5 }}
                  >
                    <ResetIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Button
                  component={Link}
                  href="/"
                  size="small"
                  variant="outlined"
                  startIcon={<HomeIcon fontSize="small" />}
                  sx={{ textTransform: "none", borderColor: "#d1d7dc", color: "#1c1d1f", fontWeight: 600 }}
                >
                  Trang chủ
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<LogoutIcon fontSize="small" />}
                  onClick={handleLogout}
                  disabled={auth.isLoggingOut}
                  sx={{ textTransform: "none", fontWeight: 600, bgcolor: "#1c1d1f", "&:hover": { bgcolor: "#323539" } }}
                >
                  {auth.isLoggingOut ? t("authWorking") : t("logout")}
                </Button>
              </Stack>
            </Toolbar>
          </AppBar>

          <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, sm: 3 }, maxWidth: 1380, width: "100%", mx: "auto" }}>
            {backendState === "error" && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                Không thể kết nối endpoint `/admin/dashboard` từ máy chủ API, đang dùng dữ liệu cục bộ.
              </Alert>
            )}
            {children}
          </Box>
        </Box>
      </Box>

      <Dialog open={resetDialogOpen} onClose={() => setResetDialogOpen(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Khôi phục dữ liệu mẫu Admin?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Toàn bộ người dùng, danh mục, khóa học, đơn hàng, mã giảm giá, hoàn tiền và đánh giá sẽ được đưa về dữ liệu mẫu ban đầu.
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
            Khôi phục
          </Button>
        </DialogActions>
      </Dialog>
    </AdminShellContext.Provider>
  );
}
