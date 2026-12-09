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
  downloadCsvFile,
  mergeOrdersWithStudentStore,
} from "../../../lib/admin-helpers";
import { formatVnd } from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useStudentStore } from "../../../lib/use-student-store";

type ReportRange = "30days" | "6months" | "all";

const RANGE_MULTIPLIER: Record<ReportRange, number> = {
  "30days": 1,
  "6months": 4.2,
  all: 6.5,
};

export default function AdminReportsPage() {
  const { store, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();
  const [range, setRange] = useState<ReportRange>("6months");

  const report = useMemo(() => {
    if (!store) return null;

    const orders = mergeOrdersWithStudentStore(store.orders, studentStore);
    const paidOrders = orders.filter((o) => o.trangThai === "DaThanhToan");
    const refundedOrders = orders.filter(
      (o) =>
        o.trangThai === "DaHoanTien" || o.trangThai === "HoanTienMotPhan",
    );

    const factor = RANGE_MULTIPLIER[range];
    const basePaid = paidOrders.reduce((s, o) => s + o.tongThanhToan, 0);
    const baseDiscount = paidOrders.reduce((s, o) => s + o.soTienGiam, 0);
    const baseRefund = refundedOrders.reduce((s, o) => s + o.tongThanhToan, 0);

    const grossRevenue = Math.round((basePaid + baseDiscount) * factor);
    const totalRefund = Math.round(baseRefund * factor);
    const netRevenue = Math.round(basePaid * factor);
    const commissionRate = store.settings.tyLeHoaHongNenTang / 100;
    const platformCommission = Math.round(netRevenue * commissionRate);
    const instructorPayout = netRevenue - platformCommission;

    const categoryMap = new Map<
      string,
      { category: string; courses: number; students: number; revenue: number }
    >();

    for (const course of store.courses) {
      const current = categoryMap.get(course.danhMuc) ?? {
        category: course.danhMuc,
        courses: 0,
        students: 0,
        revenue: 0,
      };
      const effectivePrice = course.giaKhuyenMai ?? course.giaGoc;
      current.courses += 1;
      current.students += course.soHocVien;
      current.revenue += Math.round(
        (course.soHocVien * effectivePrice) / 100,
      );
      categoryMap.set(course.danhMuc, current);
    }

    const byCategory = Array.from(categoryMap.values()).sort(
      (a, b) => b.revenue - a.revenue,
    );
    const maxCategoryRevenue = Math.max(
      ...byCategory.map((item) => item.revenue),
      1,
    );

    const topCourses = [...store.courses]
      .filter((c) => c.trangThai === "DaDuyet")
      .map((course) => {
        const price = course.giaKhuyenMai ?? course.giaGoc;
        const estimatedRevenue = Math.round((course.soHocVien * price) / 120);
        return {
          ...course,
          estimatedRevenue,
          platformShare: Math.round(estimatedRevenue * commissionRate),
        };
      })
      .sort((a, b) => b.estimatedRevenue - a.estimatedRevenue)
      .slice(0, 5);

    const instructorMap = new Map<
      string,
      {
        name: string;
        email: string;
        courses: number;
        students: number;
        gross: number;
        netInstructor: number;
      }
    >();

    for (const course of store.courses) {
      const price = course.giaKhuyenMai ?? course.giaGoc;
      const estimatedGross = Math.round((course.soHocVien * price) / 120);
      const current = instructorMap.get(course.giangVien) ?? {
        name: course.giangVien,
        email: course.emailGiangVien,
        courses: 0,
        students: 0,
        gross: 0,
        netInstructor: 0,
      };
      current.courses += 1;
      current.students += course.soHocVien;
      current.gross += estimatedGross;
      current.netInstructor += Math.round(estimatedGross * (1 - commissionRate));
      instructorMap.set(course.giangVien, current);
    }

    const topInstructors = Array.from(instructorMap.values()).sort(
      (a, b) => b.gross - a.gross,
    );

    return {
      grossRevenue,
      totalRefund,
      netRevenue,
      platformCommission,
      instructorPayout,
      paidCount: paidOrders.length,
      byCategory,
      maxCategoryRevenue,
      topCourses,
      topInstructors,
    };
  }, [range, store, studentStore]);

  const handleExportCsv = () => {
    if (!report || !store) return;
    const rows: string[][] = [
      ["Bao cao thong ke doanh thu Udemy Admin", `Ky bao cao: ${range}`],
      [
        "Tong doanh thu gop",
        "Doanh thu rong",
        "Tong hoan tien",
        `Hoa hong nen tang (${store.settings.tyLeHoaHongNenTang}%)`,
        "Thu nhap giang vien",
      ],
      [
        String(report.grossRevenue),
        String(report.netRevenue),
        String(report.totalRefund),
        String(report.platformCommission),
        String(report.instructorPayout),
      ],
      [],
      ["Top Khoa Hoc", "Giang vien", "Danh muc", "Hoc vien", "Doanh thu uoc tinh"],
      ...report.topCourses.map((c) => [
        c.tenKhoaHoc,
        c.giangVien,
        c.danhMuc,
        String(c.soHocVien),
        String(c.estimatedRevenue),
      ]),
    ];
    downloadCsvFile(`bao-cao-thong-ke-${range}.csv`, rows);
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store || !report) return null;

  return (
    <Box>
      <AdminPageHeader
        title="Báo cáo thống kê"
        subtitle="Tổng hợp doanh thu, hoa hồng nền tảng, thu nhập giảng viên và hoạt động học tập."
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
              <MenuItem value="30days">30 ngày gần nhất</MenuItem>
              <MenuItem value="6months">6 tháng gần nhất</MenuItem>
              <MenuItem value="all">Toàn thời gian</MenuItem>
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
          label="Doanh thu gộp"
          value={formatVnd(report.grossRevenue)}
          hint={`Hoàn trả: ${formatVnd(report.totalRefund)}`}
          icon={<GrowthIcon />}
          accentColor="#5624d0"
        />
        <AdminStatCard
          label="Doanh thu ròng"
          value={formatVnd(report.netRevenue)}
          hint={`${report.paidCount} đơn hàng đã đối soát`}
          icon={<NetRevenueIcon />}
          accentColor="#0f766e"
        />
        <AdminStatCard
          label={`Hoa hồng nền tảng (${store.settings.tyLeHoaHongNenTang}%)`}
          value={formatVnd(report.platformCommission)}
          hint={`Giảng viên nhận: ${formatVnd(report.instructorPayout)}`}
          icon={<CommissionIcon />}
          accentColor="#b45309"
        />
        <AdminStatCard
          label="Tỷ lệ hoàn thành & Hoạt động"
          value={`${store.users.filter((u) => u.trangThai === "HoatDong").length}/${store.users.length}`}
          hint={`${store.coupons.filter((c) => c.dangHoatDong).length} mã giảm giá đang chạy`}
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
            Doanh thu theo danh mục
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Quy đổi theo quy mô học viên và giá bán thực tế
          </Typography>

          <Stack spacing={2} sx={{ mt: 2.5 }}>
            {report.byCategory.map((item) => {
              const pct = Math.round(
                (item.revenue / report.maxCategoryRevenue) * 100,
              );
              return (
                <Box key={item.category}>
                  <Stack
                    direction="row"
                    sx={{
                      justifyContent: "space-between",
                      alignItems: "center",
                      mb: 0.75,
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {item.category}
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {formatVnd(item.revenue)}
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
                    {item.courses} khóa học • {item.students.toLocaleString("vi-VN")} lượt ghi danh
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
                  <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Doanh thu</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>
                    Thực nhận ({100 - store.settings.tyLeHoaHongNenTang}%)
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {report.topInstructors.map((inst) => (
                  <TableRow key={inst.name} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {inst.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {inst.email}
                      </Typography>
                    </TableCell>
                    <TableCell>{inst.courses}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>
                      {formatVnd(inst.gross)}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 700, color: "#0f766e" }}>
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
            Top khóa học đóng góp doanh thu cao nhất
          </Typography>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: "#f8f9fb" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Danh mục</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Học viên</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Doanh thu quy đổi</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Hoa hồng nền tảng</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {report.topCourses.map((course) => (
                <TableRow key={course.id} hover>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {course.tenKhoaHoc}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      GV: {course.giangVien}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip label={course.danhMuc} size="small" />
                  </TableCell>
                  <TableCell>
                    {course.soHocVien.toLocaleString("vi-VN")}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>
                    {formatVnd(course.estimatedRevenue)}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700, color: "#5624d0" }}>
                    {formatVnd(course.platformShare)}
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
