"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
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
  School as CourseIcon,
  VerifiedUser as VerifiedIcon,
} from "@mui/icons-material";
import {
  AdminPageHeader,
  AdminStatCard,
} from "../../../components/admin-page-header";
import { useAdminShellContext } from "../../../lib/admin-context";
import {
  computeUnifiedPlatformMetrics,
  formatDateTimeVi,
  ORDER_STATUS_META,
  PAYMENT_GATEWAY_LABELS,
  USER_ROLE_META,
  USER_STATUS_META,
} from "../../../lib/admin-helpers";
import { formatVnd } from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useStudentStore } from "../../../lib/use-student-store";

export default function AdminDashboardPage() {
  const { backendMessage } = useAdminShellContext();
  const { store, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();

  const metrics = useMemo(() => {
    if (!store) return null;
    return computeUnifiedPlatformMetrics(store, studentStore);
  }, [store, studentStore]);

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }
  if (!store || !metrics) {
    return null;
  }

  const {
    userBreakdown,
    courseBreakdown,
    allOrders,
    paidOrders,
    pendingOrders,
    refundedOrders,
    cancelledOrders,
    finance,
    pendingQueue,
    categoryMetrics,
    userActivities,
  } = metrics;

  const peopleOverview = userActivities
    .filter((entry) => entry.user.vaiTro !== "Admin")
    .slice(0, 6);

  return (
    <Box>
      <AdminPageHeader
        title="Tổng quan hệ thống"
        subtitle="Số liệu đồng bộ trực tiếp giữa Học viên, Giảng viên, Khóa học, Đơn hàng và Báo cáo tài chính."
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

      {/* Hàng 1: 4 thẻ KPI tổng hợp — khớp 100% với các trang quản lý */}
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
          value={courseBreakdown.total}
          hint={`${courseBreakdown.approved} đã duyệt · ${courseBreakdown.pending} chờ duyệt · ${courseBreakdown.rejected + courseBreakdown.draftOrDisabled} khác`}
          icon={<CourseIcon />}
          accentColor="#0f766e"
        />
        <AdminStatCard
          label="Đơn hàng"
          value={allOrders.length}
          hint={`${paidOrders.length} đã duyệt · ${pendingOrders.length} chờ duyệt · ${refundedOrders.length + cancelledOrders.length} hoàn/hủy`}
          icon={<OrderIcon />}
          accentColor="#1d4ed8"
        />
        <AdminStatCard
          label="Doanh thu đã duyệt"
          value={formatVnd(finance.paidRevenue)}
          hint={`Hoa hồng (${finance.commissionRate}%): ${formatVnd(finance.platformCommission)} · GV: ${formatVnd(finance.instructorPayout)}`}
          icon={<RevenueIcon />}
          accentColor="#b45309"
        />
      </Box>

      {/* Hàng 2: 2 thẻ MUI cân bằng chiều cao — Hàng chờ duyệt & Tài chính + Danh mục */}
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
            Tác vụ quản trị & Hàng chờ ({pendingQueue.totalPendingApprovals})
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ mb: 1.5 }}>
            Nhấn để xử lý trực tiếp từng nghiệp vụ liên kết
          </Typography>
          <Divider />
          <List disablePadding sx={{ flex: 1 }}>
            <ListItem
              disableGutters
              secondaryAction={
                <Button component={Link} href="/admin/orders" size="small" variant="outlined" sx={{ textTransform: "none" }}>
                  Duyệt đơn ({pendingQueue.pendingOrders})
                </Button>
              }
            >
              <ListItemText
                primary={`${pendingQueue.pendingOrders} đơn hàng chờ duyệt`}
                secondary={`Tổng giá trị chờ xác nhận: ${formatVnd(finance.pendingRevenue)}`}
                slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 14 } } }}
              />
            </ListItem>
            <Divider />
            <ListItem
              disableGutters
              secondaryAction={
                <Button component={Link} href="/admin/refunds" size="small" variant="outlined" sx={{ textTransform: "none" }}>
                  Xử lý ({pendingQueue.pendingRefunds})
                </Button>
              }
            >
              <ListItemText
                primary={`${pendingQueue.pendingRefunds} yêu cầu hoàn tiền chờ duyệt`}
                secondary={`Tổng hoàn tiền đã chi: ${formatVnd(finance.refundedAmount)}`}
                slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 14 } } }}
              />
            </ListItem>
            <Divider />
            <ListItem
              disableGutters
              secondaryAction={
                <Button component={Link} href="/admin/reviews" size="small" variant="outlined" sx={{ textTransform: "none" }}>
                  Kiểm tra
                </Button>
              }
            >
              <ListItemText
                primary={`${pendingQueue.hiddenReviews} đánh giá đang ẩn`}
                secondary={`Tổng ${metrics.allReviews.length} đánh giá (${pendingQueue.visibleReviews} hiển thị)`}
                slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 14 } } }}
              />
            </ListItem>
            <Divider />
            <ListItem
              disableGutters
              secondaryAction={
                <Button component={Link} href="/admin/coupons" size="small" variant="outlined" sx={{ textTransform: "none" }}>
                  Quản lý mã
                </Button>
              }
            >
              <ListItemText
                primary={`${pendingQueue.activeCoupons} mã giảm giá đang hoạt động`}
                secondary={`Trên tổng ${store.coupons.length} mã khuyến mãi`}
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
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Đối soát tài chính & Danh mục
              </Typography>
              <Button component={Link} href="/admin/reports" size="small" sx={{ textTransform: "none", fontWeight: 700 }}>
                Báo cáo chi tiết
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Tổng hợp chính xác từ {paidOrders.length} đơn hàng đã duyệt
            </Typography>
          </Box>

          <TableContainer>
            <Table size="small">
              <TableBody>
                <TableRow>
                  <TableCell sx={{ color: "#475467" }}>Tổng doanh thu đã duyệt</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>{formatVnd(finance.paidRevenue)}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell sx={{ color: "#475467" }}>Hoa hồng nền tảng ({finance.commissionRate}%)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: "#5624d0" }}>
                    {formatVnd(finance.platformCommission)}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell sx={{ color: "#475467" }}>Thu nhập giảng viên ({100 - finance.commissionRate}%)</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: "#0f766e" }}>
                    {formatVnd(finance.instructorPayout)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>

          <Divider />

          <Box>
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Danh mục ({categoryMetrics.length} danh mục · {courseBreakdown.total} khóa)
              </Typography>
              <Button component={Link} href="/admin/categories" size="small" sx={{ textTransform: "none" }}>
                Chi tiết
              </Button>
            </Stack>
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: "#f8f9fb" }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Danh mục</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Ghi danh</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Doanh thu</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {categoryMetrics.map((cat) => (
                    <TableRow key={cat.id} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{cat.name}</TableCell>
                      <TableCell align="right">{cat.coursesCount}</TableCell>
                      <TableCell align="right">{cat.enrollmentsCount}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        {formatVnd(cat.paidRevenue)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </Paper>
      </Box>

      {/* Hàng 3: Quản lý Học viên & Giảng viên liên kết + Đơn hàng gần đây */}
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
                Học viên & Giảng viên ({userBreakdown.hocVien + userBreakdown.giangVien})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {userBreakdown.active} hoạt động · {userBreakdown.locked} bị khóa · {userBreakdown.inactive} ngừng hoạt động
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
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Chi tiêu / Thu nhập</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {peopleOverview.map(({ user, courseCount, totalAmount }) => {
                  const roleMeta = USER_ROLE_META[user.vaiTro];
                  const statusMeta = USER_STATUS_META[user.trangThai];
                  return (
                    <TableRow key={user.id} hover>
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
                      <TableCell align="right">{courseCount}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        {totalAmount > 0 ? formatVnd(totalAmount) : "0 ₫"}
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
                Đơn hàng gần đây ({allOrders.length})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Tự động đồng bộ từ trang Thanh toán của Học viên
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
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Tổng tiền</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {allOrders.slice(0, 6).map((order) => {
                  const statusMeta = ORDER_STATUS_META[order.trangThai];
                  return (
                    <TableRow key={order.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {order.maDonHangCode}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatDateTimeVi(order.ngayTao)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {order.tenKhachHang}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {order.emailKhachHang}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: 12.5 }}>
                        {PAYMENT_GATEWAY_LABELS[order.congThanhToan]}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatVnd(order.tongThanhToan)}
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
