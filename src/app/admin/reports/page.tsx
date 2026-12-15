"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import {
  AccountBalance as CommissionIcon,
  Download as DownloadIcon,
  People as ActiveUsersIcon,
  Receipt as NetRevenueIcon,
  TrendingUp as GrowthIcon,
} from "@mui/icons-material";
import {
  AdminPageHeader,
  AdminStatCard,
} from "../../../components/admin-page-header";
import {
  computeUnifiedPlatformMetrics,
  downloadCsvFile,
  mergeOrdersWithStudentStore,
} from "../../../lib/admin-helpers";
import { formatVnd } from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useStudentStore } from "../../../lib/use-student-store";

type ReportRange = "7days" | "30days" | "all";

export default function AdminReportsPage() {
  const { store, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();
  const [range, setRange] = useState<ReportRange>("all");

  const report = useMemo(() => {
    if (!store) return null;

    const mergedOrders = mergeOrdersWithStudentStore(store.orders, studentStore);
    const referenceMs =
      mergedOrders.length > 0
        ? Math.max(...mergedOrders.map((o) => Date.parse(o.ngayTao) || 0))
        : 0;
    const daysLimit = range === "7days" ? 7 : range === "30days" ? 30 : null;

    const filteredOrders =
      daysLimit === null
        ? mergedOrders
        : mergedOrders.filter((order) => {
            const createdMs = Date.parse(order.ngayTao);
            if (Number.isNaN(createdMs)) return true;
            return referenceMs - createdMs <= daysLimit * 86400000;
          });

    const unified = computeUnifiedPlatformMetrics(
      store,
      studentStore,
      filteredOrders,
    );

    const maxCategoryRevenue = Math.max(
      ...unified.categoryMetrics.map((item) => item.paidRevenue),
      1,
    );

    const topCourses = [...unified.courseMetrics]
      .filter((m) => m.course.trangThai === "DaDuyet")
      .sort(
        (a, b) =>
          b.paidRevenue - a.paidRevenue ||
          b.paidEnrollments - a.paidEnrollments,
      );

    const topInstructors = unified.userActivities
      .filter((entry) => entry.user.vaiTro === "GiangVien")
      .map((entry) => {
        const gross = unified.courseMetrics
          .filter(
            (m) =>
              m.course.emailGiangVien.toLowerCase() ===
                entry.user.email.toLowerCase() ||
              m.course.giangVien === entry.user.hoTen,
          )
          .reduce((sum, m) => sum + m.paidRevenue, 0);
        return {
          name: entry.user.hoTen,
          email: entry.user.email,
          courses: entry.courseCount,
          enrollments: entry.orderCount,
          gross,
          netInstructor: entry.totalAmount,
        };
      })
      .sort((a, b) => b.gross - a.gross || b.courses - a.courses);

    return {
      unified,
      maxCategoryRevenue,
      topCourses,
      topInstructors,
    };
  }, [range, store, studentStore]);

  const handleExportCsv = () => {
    if (!report || !store) return;
    const { finance, paidOrders } = report.unified;
    const rows: string[][] = [
      ["Bao cao thong ke doanh thu Udemy Admin", `Ky bao cao: ${range}`],
      [
        "Tong tien truoc giam",
        "Chiet khau",
        "Doanh thu da duyet",
        "Tong da hoan tien",
        `Hoa hong nen tang (${finance.commissionRate}%)`,
        "Thu nhap giang vien",
        "So don da duyet",
      ],
      [
        String(finance.grossBeforeDiscount),
        String(finance.discountTotal),
        String(finance.paidRevenue),
        String(finance.refundedAmount),
        String(finance.platformCommission),
        String(finance.instructorPayout),
        String(paidOrders.length),
      ],
      [],
      ["Khoa hoc", "Giang vien", "Danh muc", "Luot ghi danh", "Doanh thu", "Hoa hong nen tang"],
      ...report.topCourses.map((item) => [
        item.course.tenKhoaHoc,
        item.course.giangVien,
        item.course.danhMuc,
        String(item.paidEnrollments),
        String(item.paidRevenue),
        String(item.platformShare),
      ]),
    ];
    downloadCsvFile(`bao-cao-thong-ke-${range}.csv`, rows);
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store || !report) return null;

  const { unified, maxCategoryRevenue, topCourses, topInstructors } = report;
  const { finance, paidOrders, pendingOrders, userBreakdown, categoryMetrics } =
    unified;

  return (
    <Box>
      <AdminPageHeader
        title="Báo cáo thống kê"
        subtitle="Thống kê chính xác doanh thu thực thu, hoa hồng nền tảng và thu nhập giảng viên từ đơn hàng đã duyệt."
        action={
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            <TextField
              select
              size="small"
              label="Khoảng thời gian"
              value={range}
              onChange={(e) => setRange(e.target.value as ReportRange)}
              sx={{ minWidth: 180, bgcolor: "#fff" }}
            >
              <MenuItem value="all">Toàn thời gian</MenuItem>
              <MenuItem value="30days">30 ngày gần nhất</MenuItem>
              <MenuItem value="7days">7 ngày gần nhất</MenuItem>
            </TextField>
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              onClick={handleExportCsv}
              sx={{
                textTransform: "none",
                fontWeight: 700,
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
              }}
            >
              Xuất CSV
            </Button>
          </Stack>
        }
      />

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
          label="Giá trị gốc đơn đã duyệt"
          value={formatVnd(finance.grossBeforeDiscount)}
          hint={`Giảm giá mã: -${formatVnd(finance.discountTotal)} · Hoàn tiền: ${formatVnd(finance.refundedAmount)}`}
          icon={<GrowthIcon />}
          accentColor="#5624d0"
        />
        <AdminStatCard
          label="Doanh thu thực thu"
          value={formatVnd(finance.paidRevenue)}
          hint={`${paidOrders.length} đơn đã duyệt · ${pendingOrders.length} đơn chờ duyệt`}
          icon={<NetRevenueIcon />}
          accentColor="#0f766e"
        />
        <AdminStatCard
          label={`Hoa hồng nền tảng (${finance.commissionRate}%)`}
          value={formatVnd(finance.platformCommission)}
          hint={`Thu nhập giảng viên (${100 - finance.commissionRate}%): ${formatVnd(finance.instructorPayout)}`}
          icon={<CommissionIcon />}
          accentColor="#b45309"
        />
        <AdminStatCard
          label="Người dùng hoạt động"
          value={`${userBreakdown.active}/${userBreakdown.total}`}
          hint={`${userBreakdown.hocVien} học viên · ${userBreakdown.giangVien} giảng viên · ${userBreakdown.admin} admin`}
          icon={<ActiveUsersIcon />}
          accentColor="#1d4ed8"
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1.2fr" },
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
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            Doanh thu thực thu theo danh mục
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Tính trực tiếp từ các đơn hàng đã duyệt (tổng khớp {formatVnd(finance.paidRevenue)})
          </Typography>

          <Stack spacing={2} sx={{ mt: 2.5 }}>
            {categoryMetrics.map((item) => {
              const pct =
                item.paidRevenue > 0
                  ? Math.round((item.paidRevenue / maxCategoryRevenue) * 100)
                  : 0;
              return (
                <Box key={item.id}>
                  <Stack
                    direction="row"
                    sx={{
                      justifyContent: "space-between",
                      alignItems: "center",
                      mb: 0.75,
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {item.name}
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {formatVnd(item.paidRevenue)}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={pct}
                    sx={{
                      height: 8,
                      borderRadius: 4,
                      bgcolor: "#f0f2f5",
                      "& .MuiLinearProgress-bar": {
                        bgcolor: "#5624d0",
                        borderRadius: 4,
                      },
                    }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {item.coursesCount} khóa học · {item.enrollmentsCount} lượt ghi danh
                  </Typography>
                </Box>
              );
            })}
          </Stack>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            border: "1px solid #e4e7ec",
            borderRadius: 2.5,
            bgcolor: "#fff",
            overflow: "hidden",
          }}
        >
          <Box sx={{ px: 3, py: 2, borderBottom: "1px solid #e4e7ec" }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Hiệu quả giảng viên & Chia sẻ doanh thu
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: "#f8f9fb" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Giảng viên</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Ghi danh</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Doanh thu</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Thực nhận ({100 - finance.commissionRate}%)
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {topInstructors.map((inst) => (
                  <TableRow key={inst.email} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {inst.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {inst.email}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{inst.courses}</TableCell>
                    <TableCell align="right">{inst.enrollments}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>
                      {formatVnd(inst.gross)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: "#0f766e" }}>
                      {formatVnd(inst.netInstructor)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>

      <Paper
        elevation={0}
        sx={{
          border: "1px solid #e4e7ec",
          borderRadius: 2.5,
          bgcolor: "#fff",
          overflow: "hidden",
        }}
      >
        <Box sx={{ px: 3, py: 2, borderBottom: "1px solid #e4e7ec" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Doanh thu theo từng khóa học đã duyệt ({topCourses.length})
          </Typography>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: "#f8f9fb" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Danh mục</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Ghi danh thực tế</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Doanh thu</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Hoa hồng nền tảng</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {topCourses.map((item) => (
                <TableRow key={item.course.id} hover>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {item.course.tenKhoaHoc}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      GV: {item.course.giangVien}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip label={item.course.danhMuc} size="small" />
                  </TableCell>
                  <TableCell align="right">{item.paidEnrollments}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    {formatVnd(item.paidRevenue)}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: "#5624d0" }}>
                    {formatVnd(item.platformShare)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
