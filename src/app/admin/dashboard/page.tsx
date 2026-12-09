"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  LinearProgress,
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
  CheckCircleOutlined as CheckIcon,
  CurrencyExchange as RefundIcon,
  HourglassEmpty as PendingIcon,
  People as PeopleIcon,
  ReceiptLong as OrderIcon,
  School as CourseIcon,
  VerifiedUser as VerifiedIcon,
} from "@mui/icons-material";
import {
  AdminPageHeader,
  AdminStatCard,
} from "../../../components/admin-page-header";
import { useAdminShellContext } from "../../../components/admin-shell";
import {
  formatDateTimeVi,
  mergeOrdersWithStudentStore,
  mergeReviewsWithStudentStore,
  ORDER_STATUS_META,
} from "../../../lib/admin-helpers";
import { formatVnd } from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useStudentStore } from "../../../lib/use-student-store";

const MONTHLY_BASELINE = [
  { label: "T7", monthKey: "2026-07", revenue: 14500000 },
  { label: "T8", monthKey: "2026-08", revenue: 18200000 },
  { label: "T9", monthKey: "2026-09", revenue: 21400000 },
  { label: "T10", monthKey: "2026-10", revenue: 24900000 },
  { label: "T11", monthKey: "2026-11", revenue: 29600000 },
  { label: "T12", monthKey: "2026-12", revenue: 32500000 },
];

export default function AdminDashboardPage() {
  const { backendMessage } = useAdminShellContext();
  const { store, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();

  const metrics = useMemo(() => {
    if (!store) return null;

    const allOrders = mergeOrdersWithStudentStore(store.orders, studentStore);
    const allReviews = mergeReviewsWithStudentStore(
      store.reviews,
      studentStore,
    );

    const activeUsers = store.users.filter(
      (u) => u.trangThai === "HoatDong",
    ).length;
    const lockedUsers = store.users.filter(
      (u) => u.trangThai === "BiKhoa",
    ).length;
    const instructorsCount = store.users.filter(
      (u) => u.vaiTro === "GiangVien",
    ).length;

    const approvedCourses = store.courses.filter(
      (c) => c.trangThai === "DaDuyet",
    );
    const pendingCourses = store.courses.filter(
      (c) => c.trangThai === "ChoDuyet",
    );
    const rejectedCourses = store.courses.filter(
      (c) => c.trangThai === "TuChoi",
    );

    const paidOrders = allOrders.filter((o) => o.trangThai === "DaThanhToan");
    const pendingOrders = allOrders.filter(
      (o) => o.trangThai === "ChoThanhToan",
    );
    const paidOrderRevenue = paidOrders.reduce(
      (sum, o) => sum + o.tongThanhToan,
      0,
    );
    const commissionRate = store.settings.tyLeHoaHongNenTang / 100;
    const platformCommission = Math.round(paidOrderRevenue * commissionRate);

    const pendingRefunds = store.refunds.filter(
      (r) => r.trangThai === "ChoDuyet",
    );
    const hiddenReviews = allReviews.filter((r) => r.trangThai === "An");

    const monthlySeries = MONTHLY_BASELINE.map((item) => {
      const liveMonthTotal = paidOrders
        .filter((order) => order.ngayTao.startsWith(item.monthKey))
        .reduce((sum, order) => sum + order.tongThanhToan, 0);
      const total = item.revenue + liveMonthTotal;
      return {
        ...item,
        total,
        commission: Math.round(total * commissionRate),
      };
    });

    const maxMonthlyTotal = Math.max(
      ...monthlySeries.map((m) => m.total),
      1,
    );

    const categoryStats = store.categories.map((cat) => {
      const catCourses = store.courses.filter(
        (c) => c.danhMuc === cat.tenDanhMuc,
      );
      const learners = catCourses.reduce((sum, c) => sum + c.soHocVien, 0);
      return {
        id: cat.id,
        name: cat.tenDanhMuc,
        coursesCount: catCourses.length,
        learners,
      };
    });

    const totalLearners = Math.max(
      categoryStats.reduce((sum, item) => sum + item.learners, 0),
      1,
    );

    return {
      allOrders,
      activeUsers,
      lockedUsers,
      instructorsCount,
      approvedCourses,
      pendingCourses,
      rejectedCourses,
      paidOrders,
      pendingOrders,
      paidOrderRevenue,
      platformCommission,
      pendingRefunds,
      hiddenReviews,
      monthlySeries,
      maxMonthlyTotal,
      categoryStats,
      totalLearners,
    };
  }, [store, studentStore]);

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!store || !metrics) {
    return null;
  }

  return (
    <Box>
      <AdminPageHeader
        title="Tổng quan hệ thống"
        subtitle="Theo dõi tăng trưởng người dùng, kiểm duyệt khóa học và hiệu quả doanh thu nền tảng."
        action={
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
          label="Tổng người dùng"
          value={store.users.length}
          hint={`${metrics.activeUsers} hoạt động • ${metrics.instructorsCount} giảng viên • ${metrics.lockedUsers} bị khóa`}
          icon={<PeopleIcon />}
          accentColor="#5624d0"
        />
        <AdminStatCard
          label="Khóa học trên hệ thống"
          value={store.courses.length}
          hint={`${metrics.approvedCourses.length} đã duyệt • ${metrics.pendingCourses.length} chờ duyệt`}
          icon={<CourseIcon />}
          accentColor="#0f766e"
        />
        <AdminStatCard
          label="Tổng đơn hàng"
          value={metrics.allOrders.length}
          hint={`${metrics.paidOrders.length} đơn đã thanh toán thành công`}
          icon={<OrderIcon />}
          accentColor="#1d4ed8"
        />
        <AdminStatCard
          label="Doanh thu đơn hàng"
          value={formatVnd(metrics.paidOrderRevenue)}
          hint={`Hoa hồng (${store.settings.tyLeHoaHongNenTang}%): ${formatVnd(metrics.platformCommission)}`}
          icon={<RevenueIcon />}
          accentColor="#b45309"
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1.6fr 1fr" },
          gap: 2.5,
          mb: 3,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 3,
            border: "1px solid #e4e7ec",
            borderRadius: 2.5,
            bgcolor: "#fff",
          }}
        >
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "center", mb: 2.5 }}
          >
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Doanh thu & Hoa hồng 6 tháng gần nhất
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Tỷ lệ hoa hồng hiện tại: {store.settings.tyLeHoaHongNenTang}% nền tảng /{" "}
                {100 - store.settings.tyLeHoaHongNenTang}% giảng viên
              </Typography>
            </Box>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: "2px",
                    bgcolor: "#5624d0",
                  }}
                />
                <Typography variant="caption">Doanh thu</Typography>
              </Stack>
              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: "2px",
                    bgcolor: "#10b981",
                  }}
                />
                <Typography variant="caption">Hoa hồng</Typography>
              </Stack>
            </Stack>
          </Stack>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(6, 1fr)",
              gap: 2,
              alignItems: "end",
              height: 220,
              pt: 2,
            }}
          >
            {metrics.monthlySeries.map((month) => {
              const totalPct = Math.round(
                (month.total / metrics.maxMonthlyTotal) * 100,
              );
              const commissionPct = Math.round(
                (month.commission / metrics.maxMonthlyTotal) * 100,
              );
              return (
                <Stack
                  key={month.label}
                  spacing={1}
                  sx={{
                    alignItems: "center",
                    height: "100%",
                    justifyContent: "flex-end",
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: 700,
                      color: "#475467",
                      fontSize: 11,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {(month.total / 1000000).toFixed(1)}tr
                  </Typography>
                  <Box
                    sx={{
                      width: "100%",
                      maxWidth: 52,
                      height: "150px",
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "center",
                      gap: 0.75,
                    }}
                  >
                    <Box
                      sx={{
                        width: 18,
                        height: `${Math.max(totalPct, 8)}%`,
                        bgcolor: "#5624d0",
                        borderRadius: "4px 4px 0 0",
                        transition: "height 0.3s ease",
                      }}
                    />
                    <Box
                      sx={{
                        width: 14,
                        height: `${Math.max(commissionPct, 6)}%`,
                        bgcolor: "#10b981",
                        borderRadius: "4px 4px 0 0",
                        transition: "height 0.3s ease",
                      }}
                    />
                  </Box>
                  <Typography
                    variant="caption"
                    sx={{ fontWeight: 700, color: "#1c1d1f" }}
                  >
                    {month.label}
                  </Typography>
                </Stack>
              );
            })}
          </Box>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            p: 3,
            border: "1px solid #e4e7ec",
            borderRadius: 2.5,
            bgcolor: "#fff",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
              Tác vụ cần xử lý ngay
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Cập nhật theo thời gian thực từ hàng chờ quản trị
            </Typography>

            <Stack spacing={1.5} sx={{ mt: 2 }}>
              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1.5,
                }}
              >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                  <OrderIcon sx={{ color: "#7c3aed" }} />
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {metrics.pendingOrders.length} đơn hàng chờ duyệt
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Xác nhận thanh toán để mở khóa học cho học viên
                    </Typography>
                  </Box>
                </Stack>
                <Button
                  component={Link}
                  href="/admin/orders"
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "none", fontWeight: 600 }}
                >
                  Duyệt đơn
                </Button>
              </Paper>

              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1.5,
                }}
              >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                  <PendingIcon sx={{ color: "#d97706" }} />
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {metrics.pendingCourses.length} khóa học chờ duyệt
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {metrics.rejectedCourses.length} khóa học đã từ chối
                    </Typography>
                  </Box>
                </Stack>
                <Button
                  component={Link}
                  href="/admin/courses"
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "none", fontWeight: 600 }}
                >
                  Duyệt ngay
                </Button>
              </Paper>

              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1.5,
                }}
              >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                  <RefundIcon sx={{ color: "#2563eb" }} />
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {metrics.pendingRefunds.length} yêu cầu hoàn tiền
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Cần đối soát và phê duyệt hoàn trả
                    </Typography>
                  </Box>
                </Stack>
                <Button
                  component={Link}
                  href="/admin/refunds"
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "none", fontWeight: 600 }}
                >
                  Xử lý
                </Button>
              </Paper>

              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1.5,
                }}
              >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                  <CheckIcon sx={{ color: "#059669" }} />
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {metrics.hiddenReviews.length} đánh giá đang ẩn
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Kiểm soát chất lượng bình luận học viên
                    </Typography>
                  </Box>
                </Stack>
                <Button
                  component={Link}
                  href="/admin/reviews"
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "none", fontWeight: 600 }}
                >
                  Kiểm tra
                </Button>
              </Paper>
            </Stack>
          </Box>

          <Box sx={{ mt: 2.5 }}>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="caption" sx={{ fontWeight: 700, color: "#475467" }}>
              PHÂN BỔ HỌC VIÊN THEO DANH MỤC
            </Typography>
            <Stack spacing={1.25} sx={{ mt: 1.25 }}>
              {metrics.categoryStats.slice(0, 4).map((cat) => {
                const pct = Math.round(
                  (cat.learners / metrics.totalLearners) * 100,
                );
                return (
                  <Box key={cat.id}>
                    <Stack
                      direction="row"
                      sx={{ justifyContent: "space-between", mb: 0.5 }}
                    >
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>
                        {cat.name} ({cat.coursesCount} khóa)
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {pct}%
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={pct}
                      sx={{
                        height: 6,
                        borderRadius: 3,
                        bgcolor: "#f0f2f5",
                        "& .MuiLinearProgress-bar": {
                          bgcolor: "#5624d0",
                          borderRadius: 3,
                        },
                      }}
                    />
                  </Box>
                );
              })}
            </Stack>
          </Box>
        </Paper>
      </Box>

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
            px: 3,
            py: 2,
            borderBottom: "1px solid #e4e7ec",
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Đơn hàng gần đây
          </Typography>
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
                <TableCell sx={{ fontWeight: 700 }}>Mã đơn hàng</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Học viên</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Cổng thanh toán</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Tổng thanh toán</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Thời gian</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {metrics.allOrders.slice(0, 5).map((order) => {
                const statusMeta = ORDER_STATUS_META[order.trangThai];
                return (
                  <TableRow key={order.id} hover>
                    <TableCell sx={{ fontWeight: 700 }}>
                      {order.maDonHangCode}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {order.tenKhachHang}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {order.emailKhachHang}
                      </Typography>
                    </TableCell>
                    <TableCell>{order.congThanhToan}</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>
                      {formatVnd(order.tongThanhToan)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={statusMeta.label}
                        color={statusMeta.color}
                        size="small"
                      />
                    </TableCell>
                    <TableCell sx={{ color: "#6a6f73", fontSize: 13 }}>
                      {formatDateTimeVi(order.ngayTao)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
