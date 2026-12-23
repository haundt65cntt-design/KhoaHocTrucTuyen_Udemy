"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import {
  ArrowForward as ArrowForwardIcon,
  AttachMoney as RevenueIcon,
  People as PeopleIcon,
  ReceiptLong as OrderIcon,
  Refresh as RefreshIcon,
  School as CourseIcon,
  VerifiedUser as VerifiedIcon,
} from "@mui/icons-material";
import {
  AdminPageHeader,
  AdminStatCard,
} from "../../../components/admin-page-header";
import { useAdminShellContext } from "../../../lib/admin-context";
import {
  formatDateTimeVi,
  ORDER_STATUS_META,
  USER_ROLE_META,
  USER_STATUS_META,
} from "../../../lib/admin-helpers";
import { formatVnd } from "../../../lib/admin-store";
import {
  fetchBackendUsers,
  type BackendUserRecord,
} from "../../../lib/auth-api";
import { useAdminStore } from "../../../lib/use-admin-store";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import {
  getCategories,
  type BackendCategory,
} from "../../../services/categories-api";
import { getPublicCourses } from "../../../services/courses-api";
import {
  getAdminCouponsApi,
  getAdminOrdersApi,
  getAdminRefundsApi,
  getAdminRevenueReportApi,
  getAdminUsersSummaryApi,
  type AdminUsersSummaryResponse,
  type BackendAdminCoupon,
  type BackendOrder,
  type BackendRefundRecord,
  type BackendRevenueReport,
} from "../../../services/payments-api";

export default function AdminDashboardPage() {
  const { backendMessage } = useAdminShellContext();
  const { store } = useAdminStore();

  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [users, setUsers] = useState<BackendUserRecord[]>([]);
  const [usersSummary, setUsersSummary] =
    useState<AdminUsersSummaryResponse | null>(null);
  const [totalCourses, setTotalCourses] = useState(0);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [totalOrdersCount, setTotalOrdersCount] = useState(0);
  const [refunds, setRefunds] = useState<BackendRefundRecord[]>([]);
  const [coupons, setCoupons] = useState<BackendAdminCoupon[]>([]);
  const [revenueReport, setRevenueReport] =
    useState<BackendRevenueReport | null>(null);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setApiError("");
    try {
      const [
        backendUsers,
        summaryRes,
        publicCoursesRes,
        cats,
        ordersRes,
        refundsRes,
        couponsRes,
        revReport,
      ] = await Promise.all([
        fetchBackendUsers(),
        getAdminUsersSummaryApi().catch(() => null),
        getPublicCourses(1, 50),
        getCategories().catch(() => []),
        getAdminOrdersApi(1, 50),
        getAdminRefundsApi(1, 50),
        getAdminCouponsApi(1, 50),
        getAdminRevenueReportApi({ groupBy: "month" }),
      ]);

      setUsers(backendUsers);
      setUsersSummary(summaryRes);
      setTotalCourses(
        publicCoursesRes.total || publicCoursesRes.items.length,
      );
      setCategories(cats);
      setOrders(ordersRes.items ?? []);
      setTotalOrdersCount(
        ordersRes.pagination?.total ?? (ordersRes.items?.length ?? 0),
      );
      setRefunds(refundsRes.items ?? []);
      setCoupons(couponsRes.items ?? []);
      setRevenueReport(revReport);
    } catch (err) {
      setApiError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể tải dữ liệu tổng quan từ máy chủ.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDashboardData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboardData]);

  const userBreakdown = useMemo(() => {
    const hocVien =
      usersSummary?.tongHocVien ??
      users.filter((u) => u.vaiTro === "HocVien").length;
    const giangVien =
      usersSummary?.tongGiangVien ??
      users.filter((u) => u.vaiTro === "GiangVien").length;
    const admin =
      usersSummary?.tongAdmin ??
      users.filter((u) => u.vaiTro === "Admin").length;
    const active = users.filter((u) => u.trangThai === "HoatDong").length;
    const locked = users.filter((u) => u.trangThai === "BiKhoa").length;
    const inactive = users.filter((u) => u.trangThai === "NgungHoatDong").length;
    return {
      total: usersSummary?.tongNguoiDung ?? users.length,
      hocVien,
      giangVien,
      admin,
      active,
      locked,
      inactive,
    };
  }, [users, usersSummary]);

  const orderStats = useMemo(() => {
    const paid = orders.filter((o) => o.trangThai === "DaThanhToan");
    const pending = orders.filter((o) => o.trangThai === "ChoThanhToan");
    const other = orders.filter(
      (o) => o.trangThai !== "DaThanhToan" && o.trangThai !== "ChoThanhToan",
    );
    const pendingRevenue = pending.reduce(
      (sum, o) => sum + (Number(o.tongThanhToan) || 0),
      0,
    );
    return {
      paidCount:
        revenueReport?.tongQuan.soDonHangThanhCong ?? paid.length,
      pendingCount: pending.length,
      otherCount: other.length,
      pendingRevenue,
    };
  }, [orders, revenueReport]);

  const pendingRefundsCount = useMemo(
    () => refunds.filter((r) => r.trangThai === "ChoDuyet").length,
    [refunds],
  );
  const activeCouponsCount = useMemo(
    () => coupons.filter((c) => c.dangHoatDong).length,
    [coupons],
  );

  const visibleReviews = store?.reviews.filter((r) => r.trangThai === "HienThi").length ?? 0;
  const hiddenReviews = store?.reviews.filter((r) => r.trangThai === "An").length ?? 0;
  const totalReviews = store?.reviews.length ?? 0;

  const peopleOverview = useMemo(() => {
    const spendingByUser = new Map<number, number>();
    for (const order of orders) {
      if (order.trangThai === "DaThanhToan" && order.maNguoiDung) {
        spendingByUser.set(
          order.maNguoiDung,
          (spendingByUser.get(order.maNguoiDung) ?? 0) +
            (Number(order.tongThanhToan) || 0),
        );
      }
    }

    const earningByInstructor = new Map<number, number>();
    for (const gv of revenueReport?.doanhThuTheoGiangVien ?? []) {
      earningByInstructor.set(gv.maGiangVien, gv.thuNhapThucNhan);
    }

    return users
      .filter((u) => u.vaiTro !== "Admin")
      .slice(-6)
      .reverse()
      .map((u) => ({
        user: u,
        amount:
          u.vaiTro === "GiangVien"
            ? earningByInstructor.get(u.maNguoiDung) ?? 0
            : spendingByUser.get(u.maNguoiDung) ?? 0,
      }));
  }, [orders, revenueReport, users]);

  const tongQuan = revenueReport?.tongQuan;
  const commissionRate = tongQuan?.tyLeHoaHongHienTai ?? 30;
  const netRevenue = tongQuan?.doanhThuRong ?? 0;
  const platformCommission = tongQuan?.hoaHongNenTang ?? 0;
  const instructorPayout = tongQuan?.thuNhapGiangVien ?? 0;
  const refundedAmount = tongQuan?.tongTienHoanTra ?? 0;

  return (
    <Box>
      <AdminPageHeader
        title="Tổng quan hệ thống"
        subtitle="Số liệu đồng bộ trực tiếp từ Backend PostgreSQL: Người dùng, Khóa học, Đơn hàng, Hoàn tiền & Tài chính."
        action={
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            {isLoading && <CircularProgress size={18} />}
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              disabled={isLoading}
              onClick={() => void loadDashboardData()}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Làm mới
            </Button>
            <Button
              component={Link}
              href="/admin/reports"
              variant="contained"
              endIcon={<ArrowForwardIcon />}
              sx={{
                textTransform: "none",
                fontWeight: 700,
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
              }}
            >
              Xem báo cáo chi tiết
            </Button>
          </Stack>
        }
      />

      {backendMessage && (
        <Alert
          icon={<VerifiedIcon fontSize="small" />}
          severity="success"
          sx={{ mb: 3, borderRadius: 2 }}
        >
          Kết nối RBAC Backend: <strong>{backendMessage}</strong>
        </Alert>
      )}

      {apiError && (
        <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
          {apiError}
        </Alert>
      )}

      {/* Hàng 1: 4 thẻ KPI tổng hợp từ dữ liệu thật Backend */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, 1fr)",
            xl: "repeat(4, 1fr)",
          },
          gap: 2.5,
          mb: 3,
        }}
      >
        <AdminStatCard
          label="Người dùng hệ thống"
          value={userBreakdown.total}
          hint={`${userBreakdown.hocVien} học viên · ${userBreakdown.giangVien} giảng viên · ${userBreakdown.admin} admin`}
          icon={<PeopleIcon />}
          accentColor="#5624d0"
        />
        <AdminStatCard
          label="Khóa học trên nền tảng"
          value={totalCourses}
          hint={`${categories.length} danh mục đang hoạt động`}
          icon={<CourseIcon />}
          accentColor="#0f766e"
        />
        <AdminStatCard
          label="Đơn hàng"
          value={totalOrdersCount}
          hint={`${orderStats.paidCount} đã thanh toán · ${orderStats.pendingCount} chờ thanh toán · ${orderStats.otherCount} hoàn/hủy`}
          icon={<OrderIcon />}
          accentColor="#1d4ed8"
        />
        <AdminStatCard
          label="Doanh thu ròng (sau hoàn)"
          value={formatVnd(netRevenue)}
          hint={`Hoa hồng (${commissionRate}%): ${formatVnd(platformCommission)} · GV: ${formatVnd(instructorPayout)}`}
          icon={<RevenueIcon />}
          accentColor="#b45309"
        />
      </Box>

      {/* Hàng 2: Tác vụ quản trị & Tài chính + Danh mục */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
          gap: 2.5,
          mb: 3,
          alignItems: "stretch",
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            border: "1px solid #e4e7ec",
            borderRadius: 2.5,
            bgcolor: "#fff",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Tác vụ quản trị & Hàng chờ ({pendingRefundsCount})
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ mb: 1.5 }}>
            Nhấn để xử lý trực tiếp từng nghiệp vụ liên kết
          </Typography>
          <Divider />
          <List disablePadding sx={{ flex: 1 }}>
            <ListItem
              disableGutters
              secondaryAction={
                <Button
                  component={Link}
                  href="/admin/orders"
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "none" }}
                >
                  Xem đơn ({totalOrdersCount})
                </Button>
              }
            >
              <ListItemText
                primary={`${orderStats.pendingCount} đơn hàng chưa thanh toán`}
                secondary={`Tổng giá trị đang chờ: ${formatVnd(orderStats.pendingRevenue)}`}
                slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 14 } } }}
              />
            </ListItem>
            <Divider />
            <ListItem
              disableGutters
              secondaryAction={
                <Button
                  component={Link}
                  href="/admin/refunds"
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "none" }}
                >
                  Xử lý ({pendingRefundsCount})
                </Button>
              }
            >
              <ListItemText
                primary={`${pendingRefundsCount} yêu cầu hoàn tiền chờ duyệt`}
                secondary={`Tổng hoàn tiền đã duyệt: ${formatVnd(refundedAmount)}`}
                slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 14 } } }}
              />
            </ListItem>
            <Divider />
            <ListItem
              disableGutters
              secondaryAction={
                <Button
                  component={Link}
                  href="/admin/reviews"
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "none" }}
                >
                  Kiểm tra
                </Button>
              }
            >
              <ListItemText
                primary={`${hiddenReviews} đánh giá đang ẩn`}
                secondary={`Tổng ${totalReviews} đánh giá (${visibleReviews} hiển thị)`}
                slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 14 } } }}
              />
            </ListItem>
            <Divider />
            <ListItem
              disableGutters
              secondaryAction={
                <Button
                  component={Link}
                  href="/admin/coupons"
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "none" }}
                >
                  Quản lý mã
                </Button>
              }
            >
              <ListItemText
                primary={`${activeCouponsCount} mã giảm giá đang hoạt động`}
                secondary={`Trên tổng ${coupons.length} mã khuyến mãi`}
                slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 14 } } }}
              />
            </ListItem>
          </List>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            border: "1px solid #e4e7ec",
            borderRadius: 2.5,
            bgcolor: "#fff",
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          <Box>
            <Stack
              direction="row"
              sx={{ justifyContent: "space-between", alignItems: "center" }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Đối soát tài chính & Danh mục
              </Typography>
              <Button
                component={Link}
                href="/admin/reports"
                size="small"
                sx={{ textTransform: "none", fontWeight: 700 }}
              >
                Báo cáo chi tiết
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Tổng hợp chính xác từ {orderStats.paidCount} đơn hàng đã thanh toán
            </Typography>
          </Box>

          <TableContainer>
            <Table size="small">
              <TableBody>
                <TableRow>
                  <TableCell sx={{ color: "#475467" }}>
                    Doanh thu thực thu
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    {formatVnd(tongQuan?.tongDoanhThuThucThu ?? 0)}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell sx={{ color: "#475467" }}>
                    Doanh thu ròng (sau hoàn tiền)
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    {formatVnd(netRevenue)}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell sx={{ color: "#475467" }}>
                    Hoa hồng nền tảng ({commissionRate}%)
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontWeight: 700, color: "#5624d0" }}
                  >
                    {formatVnd(platformCommission)}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell sx={{ color: "#475467" }}>
                    Thu nhập giảng viên ({100 - commissionRate}%)
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontWeight: 700, color: "#0f766e" }}
                  >
                    {formatVnd(instructorPayout)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>

          <Divider />

          <Box>
            <Stack
              direction="row"
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                mb: 1,
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Danh mục ({categories.length} danh mục · {totalCourses} khóa)
              </Typography>
              <Button
                component={Link}
                href="/admin/categories"
                size="small"
                sx={{ textTransform: "none" }}
              >
                Chi tiết
              </Button>
            </Stack>
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: "#f8f9fb" }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Tên danh mục</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Slug</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {categories.slice(0, 5).map((cat) => (
                    <TableRow key={cat.maDanhMuc} hover>
                      <TableCell sx={{ fontWeight: 600 }}>
                        {cat.tenDanhMuc}
                      </TableCell>
                      <TableCell sx={{ color: "#6a6f73", fontFamily: "monospace" }}>
                        /{cat.duongDan}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </Paper>
      </Box>

      {/* Hàng 3: Học viên & Giảng viên mới nhất + Đơn hàng gần đây */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
          gap: 2.5,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            border: "1px solid #e4e7ec",
            borderRadius: 2.5,
            overflow: "hidden",
            bgcolor: "#fff",
          }}
        >
          <Stack
            direction="row"
            sx={{
              justifyContent: "space-between",
              alignItems: "center",
              px: 2.5,
              py: 1.75,
              borderBottom: "1px solid #e4e7ec",
            }}
          >
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Học viên & Giảng viên (
                {userBreakdown.hocVien + userBreakdown.giangVien})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {userBreakdown.active} hoạt động · {userBreakdown.locked} bị khóa ·{" "}
                {userBreakdown.inactive} ngừng hoạt động
              </Typography>
            </Box>
            <Button
              component={Link}
              href="/admin/users"
              size="small"
              endIcon={<ArrowForwardIcon fontSize="small" />}
              sx={{ textTransform: "none", fontWeight: 700, color: "#5624d0" }}
            >
              Quản lý tất cả
            </Button>
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: "#f8f9fb" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Họ tên</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Vai trò</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Chi tiêu / Thu nhập
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {peopleOverview.map(({ user, amount }) => {
                  const roleMeta = USER_ROLE_META[user.vaiTro] ?? {
                    label: user.vaiTro,
                    color: "default" as const,
                  };
                  const statusMeta = USER_STATUS_META[user.trangThai] ?? {
                    label: user.trangThai,
                    color: "default" as const,
                  };
                  return (
                    <TableRow key={user.maNguoiDung} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {user.hoTen}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {user.email}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={roleMeta.label}
                          color={roleMeta.color}
                          size="small"
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        {amount > 0 ? formatVnd(amount) : "0 ₫"}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={statusMeta.label}
                          color={statusMeta.color}
                          size="small"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            border: "1px solid #e4e7ec",
            borderRadius: 2.5,
            overflow: "hidden",
            bgcolor: "#fff",
          }}
        >
          <Stack
            direction="row"
            sx={{
              justifyContent: "space-between",
              alignItems: "center",
              px: 2.5,
              py: 1.75,
              borderBottom: "1px solid #e4e7ec",
            }}
          >
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Đơn hàng gần đây ({totalOrdersCount})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Đồng bộ trực tiếp từ Backend /admin/orders
              </Typography>
            </Box>
            <Button
              component={Link}
              href="/admin/orders"
              size="small"
              endIcon={<ArrowForwardIcon fontSize="small" />}
              sx={{ textTransform: "none", fontWeight: 700, color: "#5624d0" }}
            >
              Tất cả đơn hàng
            </Button>
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: "#f8f9fb" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Mã đơn</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Học viên</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Thanh toán</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Tổng tiền
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {orders.slice(0, 6).map((order) => {
                  const statusMeta =
                    ORDER_STATUS_META[
                      order.trangThai as keyof typeof ORDER_STATUS_META
                    ] ?? {
                      label: order.trangThai,
                      color: "default" as const,
                    };
                  const gateway =
                    order.thanhToan?.[0]?.congThanhToan ?? "VNPAY";
                  return (
                    <TableRow key={order.maDonHang} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {order.maDonHangCode}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {order.ngayTao
                            ? formatDateTimeVi(order.ngayTao)
                            : "—"}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {order.nguoiDung?.hoTen ||
                            `Học viên #${order.maNguoiDung ?? ""}`}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {order.nguoiDung?.email || "—"}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: 12.5 }}>{gateway}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatVnd(Number(order.tongThanhToan) || 0)}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={statusMeta.label}
                          color={statusMeta.color}
                          size="small"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>
    </Box>
  );
}
