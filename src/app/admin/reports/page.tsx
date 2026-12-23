"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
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
  Refresh as RefreshIcon,
  TrendingUp as GrowthIcon,
} from "@mui/icons-material";
import {
  AdminPageHeader,
  AdminStatCard,
} from "../../../components/admin-page-header";
import {
  downloadCsvFile,
} from "../../../lib/admin-helpers";
import { formatVnd } from "../../../lib/admin-store";
import {
  fetchBackendUsers,
  type BackendUserRecord,
} from "../../../lib/auth-api";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import {
  getAdminRevenueReportApi,
  getAdminTransactionsReportApi,
  getAdminUsersSummaryApi,
  type AdminUsersSummaryResponse,
  type BackendRevenueReport,
  type BackendTransactionsReport,
} from "../../../services/payments-api";

type ReportRange = "7days" | "30days" | "all";

function getDateParams(range: ReportRange): {
  tuNgay?: string;
  denNgay?: string;
} {
  if (range === "all") {
    return {};
  }
  const days = range === "7days" ? 7 : 30;
  const end = new Date();
  const start = new Date(end.getTime() - days * 86400000);
  return {
    tuNgay: start.toISOString().slice(0, 10),
    denNgay: end.toISOString().slice(0, 10),
  };
}

const TX_STATUS_LABELS: Record<string, { label: string; color: "success" | "warning" | "error" | "default" }> = {
  ThanhCong: { label: "Thành công", color: "success" },
  ChoXuLy: { label: "Chờ xử lý", color: "warning" },
  DaHoanTien: { label: "Đã hoàn tiền", color: "error" },
  ThatBai: { label: "Thất bại", color: "error" },
};

export default function AdminReportsPage() {
  const [range, setRange] = useState<ReportRange>("all");

  const [revenueReport, setRevenueReport] =
    useState<BackendRevenueReport | null>(null);
  const [transactionsReport, setTransactionsReport] =
    useState<BackendTransactionsReport | null>(null);
  const [usersSummary, setUsersSummary] =
    useState<AdminUsersSummaryResponse | null>(null);
  const [backendUsers, setBackendUsers] = useState<BackendUserRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const loadReports = useCallback(async (selectedRange: ReportRange) => {
    setIsLoading(true);
    setApiError("");
    const dateParams = getDateParams(selectedRange);
    try {
      const [rev, tx, summary, usersList] = await Promise.all([
        getAdminRevenueReportApi({
          ...dateParams,
          groupBy: selectedRange === "7days" ? "day" : "month",
        }),
        getAdminTransactionsReportApi(dateParams),
        getAdminUsersSummaryApi().catch(() => null),
        fetchBackendUsers().catch(() => []),
      ]);
      setRevenueReport(rev);
      setTransactionsReport(tx);
      setUsersSummary(summary);
      setBackendUsers(usersList);
    } catch (err) {
      setApiError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể tải báo cáo thống kê từ máy chủ.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReports(range);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadReports, range]);

  const userBreakdown = useMemo(() => {
    const total = usersSummary?.tongNguoiDung ?? backendUsers.length;
    const hocVien =
      usersSummary?.tongHocVien ??
      backendUsers.filter((u) => u.vaiTro === "HocVien").length;
    const giangVien =
      usersSummary?.tongGiangVien ??
      backendUsers.filter((u) => u.vaiTro === "GiangVien").length;
    const admin =
      usersSummary?.tongAdmin ??
      backendUsers.filter((u) => u.vaiTro === "Admin").length;
    const active =
      backendUsers.length > 0
        ? backendUsers.filter((u) => u.trangThai === "HoatDong").length
        : total;
    return { active, total, hocVien, giangVien, admin };
  }, [usersSummary, backendUsers]);

  const handleExportCsv = () => {
    if (!revenueReport) return;
    const { tongQuan, doanhThuTheoKhoaHoc, doanhThuTheoGiangVien } =
      revenueReport;
    const rows: string[][] = [
      ["Bao cao thong ke doanh thu Udemy Admin", `Ky bao cao: ${range}`],
      [
        "Tong doanh thu don hang",
        "Tong giam gia",
        "Doanh thu thuc thu",
        "Tong hoan tra",
        "Doanh thu rong",
        `Hoa hong nen tang (${tongQuan.tyLeHoaHongHienTai}%)`,
        "Thu nhap giang vien",
        "Don thanh cong",
        "Don da hoan tien",
      ],
      [
        String(tongQuan.tongDoanhThuDonHang),
        String(tongQuan.tongTienGiamGia),
        String(tongQuan.tongDoanhThuThucThu),
        String(tongQuan.tongTienHoanTra),
        String(tongQuan.doanhThuRong),
        String(tongQuan.hoaHongNenTang),
        String(tongQuan.thuNhapGiangVien),
        String(tongQuan.soDonHangThanhCong),
        String(tongQuan.soDonHangDaHoanTien),
      ],
      [],
      ["Khoa hoc", "Luot mua", "Doanh thu goc", "Giam gia", "Doanh thu thuc thu"],
      ...doanhThuTheoKhoaHoc.map((item) => [
        item.tenKhoaHoc,
        String(item.soLuotMua),
        String(item.doanhThuGoc),
        String(item.tienGiamGia),
        String(item.doanhThuThucThu),
      ]),
      [],
      [
        "Giang vien",
        "Email",
        "Khoa hoc ban ra",
        "Doanh thu thuc thu",
        "Hoa hong nen tang",
        "Thu nhap thuc nhan",
      ],
      ...doanhThuTheoGiangVien.map((gv) => [
        gv.hoTen,
        gv.email,
        String(gv.soKhoaHocBanRa),
        String(gv.doanhThuThucThu),
        String(gv.hoaHongNenTang),
        String(gv.thuNhapThucNhan),
      ]),
    ];
    downloadCsvFile(`bao-cao-thong-ke-${range}.csv`, rows);
  };

  if (!revenueReport && isLoading) {
    return (
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", py: 4 }}>
        <CircularProgress size={22} />
        <Typography variant="body2">
          Đang tải báo cáo thống kê từ máy chủ...
        </Typography>
      </Stack>
    );
  }

  const tongQuan = revenueReport?.tongQuan;
  const timeBuckets = revenueReport?.doanhThuTheoThoiGian ?? [];
  const coursesRevenue = revenueReport?.doanhThuTheoKhoaHoc ?? [];
  const instructorsRevenue = revenueReport?.doanhThuTheoGiangVien ?? [];
  const commissionRate = tongQuan?.tyLeHoaHongHienTai ?? 30;
  const maxTimeRevenue = Math.max(
    ...timeBuckets.map((item) => item.doanhThuThucThu),
    1,
  );
  const txByStatus = Object.entries(transactionsReport?.theoTrangThai ?? {});
  const txByGateway = Object.entries(
    transactionsReport?.theoCongThanhToan ?? {},
  );

  return (
    <Box>
      <AdminPageHeader
        title="Báo cáo thống kê"
        subtitle="Số liệu doanh thu thực thu, hoàn tiền, hoa hồng nền tảng và giao dịch đồng bộ trực tiếp từ Backend."
        action={
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            {isLoading && <CircularProgress size={18} />}
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              disabled={isLoading}
              onClick={() => void loadReports(range)}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Làm mới
            </Button>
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
              disabled={!revenueReport}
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

      {apiError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {apiError}
        </Alert>
      )}

      {tongQuan && (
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
            label="Tổng doanh thu đơn hàng"
            value={formatVnd(tongQuan.tongDoanhThuDonHang)}
            hint={`Giảm giá: -${formatVnd(tongQuan.tongTienGiamGia)} · Hoàn tiền: ${formatVnd(tongQuan.tongTienHoanTra)}`}
            icon={<GrowthIcon />}
            accentColor="#5624d0"
          />
          <AdminStatCard
            label="Doanh thu ròng (sau hoàn)"
            value={formatVnd(tongQuan.doanhThuRong)}
            hint={`${tongQuan.soDonHangThanhCong} đơn thành công · ${tongQuan.soDonHangDaHoanTien} đơn đã hoàn`}
            icon={<NetRevenueIcon />}
            accentColor="#0f766e"
          />
          <AdminStatCard
            label={`Hoa hồng nền tảng (${commissionRate}%)`}
            value={formatVnd(tongQuan.hoaHongNenTang)}
            hint={`Thu nhập giảng viên (${100 - commissionRate}%): ${formatVnd(tongQuan.thuNhapGiangVien)}`}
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
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1.2fr" },
          gap: 2.5,
          mb: 3,
        }}
      >
        <Stack spacing={2.5}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              border: "1px solid #e4e7ec",
              borderRadius: 2.5,
              bgcolor: "#fff",
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
              Doanh thu theo thời gian
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
              Tổng hợp đơn hàng có thanh toán theo kỳ (thực thu:{" "}
              {formatVnd(tongQuan?.tongDoanhThuThucThu ?? 0)})
            </Typography>
            <Stack spacing={2}>
              {timeBuckets.length > 0 ? (
                timeBuckets.map((bucket) => (
                  <Box key={bucket.thoiGian}>
                    <Stack
                      direction="row"
                      sx={{ justifyContent: "space-between", mb: 0.75 }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {bucket.thoiGian} ({bucket.soDonHang} đơn)
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {formatVnd(bucket.doanhThuThucThu)}
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.round(
                        (bucket.doanhThuThucThu / maxTimeRevenue) * 100,
                      )}
                      sx={{
                        height: 8,
                        borderRadius: 99,
                        bgcolor: "#f2f4f7",
                        "& .MuiLinearProgress-bar": {
                          bgcolor: "#5624d0",
                          borderRadius: 99,
                        },
                      }}
                    />
                  </Box>
                ))
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Chưa có dữ liệu doanh thu trong khoảng thời gian này.
                </Typography>
              )}
            </Stack>
          </Paper>

          {transactionsReport && (
            <Paper
              elevation={0}
              sx={{
                p: 3,
                border: "1px solid #e4e7ec",
                borderRadius: 2.5,
                bgcolor: "#fff",
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
                Thống kê giao dịch ({transactionsReport.tongSoGiaoDich} lượt)
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Phân bổ theo trạng thái thanh toán và cổng thanh toán
              </Typography>
              <Stack spacing={1.25}>
                {txByStatus.map(([statusKey, stat]) => {
                  const meta = TX_STATUS_LABELS[statusKey] ?? {
                    label: statusKey,
                    color: "default" as const,
                  };
                  return (
                    <Stack
                      key={statusKey}
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Chip label={meta.label} color={meta.color} size="small" />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {stat.soLuong} giao dịch · {formatVnd(stat.tongTien)}
                      </Typography>
                    </Stack>
                  );
                })}
                {txByGateway.map(([gateway, stat]) => (
                  <Stack
                    key={gateway}
                    direction="row"
                    sx={{
                      justifyContent: "space-between",
                      alignItems: "center",
                      pt: 1,
                      borderTop: "1px dashed #e4e7ec",
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      Cổng {gateway}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {stat.soLuong} giao dịch · {formatVnd(stat.tongTien)}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          )}
        </Stack>

        <Paper
          elevation={0}
          sx={{
            border: "1px solid #e4e7ec",
            borderRadius: 2.5,
            bgcolor: "#fff",
            overflow: "hidden",
          }}
        >
          <Box sx={{ p: 2.5, borderBottom: "1px solid #e4e7ec" }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Hiệu quả giảng viên & Chia sẻ doanh thu
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: "#f8f9fb" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Giảng viên</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Lượt bán
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Doanh thu
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Hoa hồng
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Thực nhận
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {instructorsRevenue.length > 0 ? (
                  instructorsRevenue.map((item) => (
                    <TableRow key={item.maGiangVien} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {item.hoTen}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {item.email}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">{item.soKhoaHocBanRa}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        {formatVnd(item.doanhThuThucThu)}
                      </TableCell>
                      <TableCell align="right" sx={{ color: "#5624d0" }}>
                        {formatVnd(item.hoaHongNenTang)}
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{ fontWeight: 700, color: "#0f766e" }}
                      >
                        {formatVnd(item.thuNhapThucNhan)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                      <Typography variant="body2" color="text.secondary">
                        Chưa có dữ liệu doanh thu giảng viên.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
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
        <Box sx={{ p: 2.5, borderBottom: "1px solid #e4e7ec" }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Doanh thu theo từng khóa học ({coursesRevenue.length})
          </Typography>
        </Box>
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: "#f8f9fb" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  Số lượt mua
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  Doanh thu gốc
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  Giảm giá
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  Doanh thu thực thu
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {coursesRevenue.length > 0 ? (
                coursesRevenue.map((item) => (
                  <TableRow key={item.maKhoaHoc} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {item.tenKhoaHoc}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Mã khóa học: #{item.maKhoaHoc}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{item.soLuotMua}</TableCell>
                    <TableCell align="right">
                      {formatVnd(item.doanhThuGoc)}
                    </TableCell>
                    <TableCell align="right" color="text.secondary">
                      {item.tienGiamGia > 0
                        ? `-${formatVnd(item.tienGiamGia)}`
                        : "0 ₫"}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {formatVnd(item.doanhThuThucThu)}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                    <Typography variant="body2" color="text.secondary">
                      Chưa có khóa học nào phát sinh giao dịch.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
