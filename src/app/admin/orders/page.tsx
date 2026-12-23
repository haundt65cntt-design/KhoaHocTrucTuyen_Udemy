"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Cancel as CancelIcon,
  CheckCircle as ApproveIcon,
  Download as DownloadIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
} from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import {
  downloadCsvFile,
  formatDateTimeVi,
  mergeOrdersWithStudentStore,
  ORDER_STATUS_META,
  PAYMENT_GATEWAY_LABELS,
} from "../../../lib/admin-helpers";
import {
  formatVnd,
  updateOrderApproval,
  type AdminOrderRecord,
  type AdminOrderStatus,
  type AdminPaymentGateway,
} from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useStudentStore } from "../../../lib/use-student-store";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import {
  getAdminOrdersApi,
  type BackendOrder,
} from "../../../services/payments-api";

function mapBackendOrderStatus(status: string): AdminOrderStatus {
  switch (status) {
    case "DaThanhToan":
      return "DaThanhToan";
    case "DaHuy":
      return "DaHuy";
    case "DaHoanTien":
    case "HoanTien":
      return "DaHoanTien";
    case "HoanTienMotPhan":
      return "HoanTienMotPhan";
    case "ChoThanhToan":
    default:
      return "ChoThanhToan";
  }
}

function mapBackendGateway(gateway?: string): AdminPaymentGateway {
  switch ((gateway || "").toUpperCase()) {
    case "MOMO":
      return "MOMO";
    case "ZALOPAY":
      return "ZALOPAY";
    case "BANK":
      return "BANK";
    case "STRIPE":
      return "STRIPE";
    case "VNPAY":
    default:
      return "VNPAY";
  }
}

function mapBackendOrderToAdminRecord(order: BackendOrder): AdminOrderRecord {
  const latestPayment = order.thanhToan?.[0];
  return {
    id: `be-${order.maDonHang}`,
    maDonHangCode: order.maDonHangCode,
    tenKhachHang: order.nguoiDung?.hoTen || `Học viên #${order.maNguoiDung ?? ""}`,
    emailKhachHang: order.nguoiDung?.email || "—",
    congThanhToan: mapBackendGateway(latestPayment?.congThanhToan),
    maGiaoDich:
      latestPayment?.maGiaoDich ||
      latestPayment?.maThamChieuNhaCungCap ||
      order.maDonHangCode,
    maGiamGia: order.maGiamGia ? `MÃ #${order.maGiamGia}` : null,
    tongTienGoc: Number(order.tongTienGoc) || 0,
    soTienGiam: Number(order.soTienGiam) || 0,
    tongThanhToan: Number(order.tongThanhToan) || 0,
    trangThai: mapBackendOrderStatus(order.trangThai),
    ngayTao:
      latestPayment?.ngayThanhToan ||
      order.ngayTao ||
      new Date().toISOString(),
    chiTiet: (order.chiTietDonHang ?? []).map((item) => {
      const giaGoc = Number(item.giaGoc) || 0;
      const soTienGiam = Number(item.soTienGiam) || 0;
      const thanhTien = Number(item.thanhTien ?? giaGoc - soTienGiam) || 0;
      return {
        courseId: item.maKhoaHoc,
        tenKhoaHoc:
          item.tenKhoaHocTaiThoiDiemMua || `Khóa học #${item.maKhoaHoc}`,
        giangVien: `Giảng viên #${item.maGiangVien ?? ""}`,
        giaGoc,
        soTienGiam,
        thanhTien,
      };
    }),
  };
}

export default function AdminOrdersPage() {
  const { store, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();

  const [backendOrders, setBackendOrders] = useState<AdminOrderRecord[]>([]);
  const [isLoadingBackend, setIsLoadingBackend] = useState(true);
  const [backendError, setBackendError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<AdminOrderStatus | "ALL">(
    "ALL",
  );
  const [gatewayFilter, setGatewayFilter] = useState<
    AdminPaymentGateway | "ALL"
  >("ALL");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadBackendOrders = useCallback(async () => {
    setIsLoadingBackend(true);
    setBackendError("");
    try {
      const res = await getAdminOrdersApi(1, 50);
      setBackendOrders((res.items ?? []).map(mapBackendOrderToAdminRecord));
    } catch (err) {
      setBackendError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể tải danh sách đơn hàng từ máy chủ.",
        ),
      );
    } finally {
      setIsLoadingBackend(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBackendOrders();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadBackendOrders]);

  const allOrders = useMemo(() => {
    const localMerged = store
      ? mergeOrdersWithStudentStore(store.orders, studentStore)
      : [];
    if (backendOrders.length === 0) {
      return localMerged;
    }
    const backendCodes = new Set(backendOrders.map((o) => o.maDonHangCode));
    const remainingLocal = localMerged.filter(
      (o) => !backendCodes.has(o.maDonHangCode),
    );
    return [...backendOrders, ...remainingLocal];
  }, [backendOrders, store, studentStore]);

  const selectedOrder = useMemo(
    () =>
      selectedOrderId
        ? allOrders.find((order) => order.id === selectedOrderId) ?? null
        : null,
    [allOrders, selectedOrderId],
  );

  const filteredOrders = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    return allOrders.filter((order) => {
      const matchesStatus =
        statusFilter === "ALL" || order.trangThai === statusFilter;
      const matchesGateway =
        gatewayFilter === "ALL" || order.congThanhToan === gatewayFilter;
      const matchesQuery =
        !normalized ||
        order.maDonHangCode.toLowerCase().includes(normalized) ||
        order.tenKhachHang.toLowerCase().includes(normalized) ||
        order.emailKhachHang.toLowerCase().includes(normalized) ||
        order.chiTiet.some((item) =>
          item.tenKhoaHoc.toLowerCase().includes(normalized),
        );
      return matchesStatus && matchesGateway && matchesQuery;
    });
  }, [allOrders, searchTerm, statusFilter, gatewayFilter]);

  const handleExportCsv = () => {
    const rows: string[][] = [
      [
        "Ma don hang",
        "Khach hang",
        "Email",
        "Cong thanh toan",
        "Ma giam gia",
        "Tong goc",
        "Giam gia",
        "Thanh toan",
        "Trang thai",
        "Ngay tao",
      ],
      ...filteredOrders.map((order) => [
        order.maDonHangCode,
        order.tenKhachHang,
        order.emailKhachHang,
        order.congThanhToan,
        order.maGiamGia ?? "",
        String(order.tongTienGoc),
        String(order.soTienGiam),
        String(order.tongThanhToan),
        ORDER_STATUS_META[order.trangThai].label,
        formatDateTimeVi(order.ngayTao),
      ]),
    ];
    downloadCsvFile("danh-sach-don-hang.csv", rows);
  };

  const handleDecision = (
    order: AdminOrderRecord,
    nextStatus: "DaThanhToan" | "DaHuy",
  ) => {
    updateOrderApproval(order.id, nextStatus);
    setToast(
      nextStatus === "DaThanhToan"
        ? `Đã duyệt đơn ${order.maDonHangCode} và mở khóa học cho ${order.tenKhachHang}.`
        : `Đã hủy đơn ${order.maDonHangCode}.`,
    );
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store) return null;

  const paidTotal = filteredOrders
    .filter((o) => o.trangThai === "DaThanhToan")
    .reduce((sum, o) => sum + o.tongThanhToan, 0);
  const pendingCount = allOrders.filter(
    (o) => o.trangThai === "ChoThanhToan",
  ).length;

  return (
    <Box>
      <AdminPageHeader
        title="Quản lý đơn hàng"
        subtitle="Theo dõi đơn hàng học viên, xác nhận thanh toán để mở khóa học hoặc hủy đơn không hợp lệ."
        action={
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            {isLoadingBackend && <CircularProgress size={18} />}
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              disabled={isLoadingBackend}
              onClick={() => void loadBackendOrders()}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Làm mới
            </Button>
            {pendingCount > 0 && (
              <Chip
                label={`${pendingCount} đơn chờ duyệt`}
                color="warning"
              />
            )}
            <Chip
              label={`Tổng đã duyệt: ${formatVnd(paidTotal)}`}
              color="primary"
              variant="outlined"
            />
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleExportCsv}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Xuất CSV
            </Button>
          </Stack>
        }
      />

      {backendError && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {backendError}
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 3,
          border: "1px solid #e4e7ec",
          borderRadius: 2.5,
          bgcolor: "#fff",
        }}
      >
        <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
          <TextField
            fullWidth
            size="small"
            placeholder="Tìm theo mã đơn hàng, tên khách hàng, email hoặc tên khóa học..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <SearchIcon sx={{ color: "action.active", mr: 1 }} />
                ),
              },
            }}
          />
          <TextField
            select
            size="small"
            label="Trạng thái"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as AdminOrderStatus | "ALL")
            }
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="ALL">Tất cả trạng thái</MenuItem>
            <MenuItem value="ChoThanhToan">Chờ Admin duyệt</MenuItem>
            <MenuItem value="DaThanhToan">Đã duyệt / Thanh toán</MenuItem>
            <MenuItem value="HoanTienMotPhan">Hoàn tiền một phần</MenuItem>
            <MenuItem value="DaHoanTien">Đã hoàn tiền</MenuItem>
            <MenuItem value="DaHuy">Đã hủy / Từ chối</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Cổng thanh toán"
            value={gatewayFilter}
            onChange={(e) =>
              setGatewayFilter(e.target.value as AdminPaymentGateway | "ALL")
            }
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="ALL">Tất cả cổng</MenuItem>
            <MenuItem value="STRIPE">Thẻ (Stripe)</MenuItem>
            <MenuItem value="MOMO">Ví MoMo</MenuItem>
            <MenuItem value="ZALOPAY">Ví ZaloPay</MenuItem>
            <MenuItem value="BANK">Chuyển khoản Ngân hàng</MenuItem>
            <MenuItem value="VNPAY">VNPAY</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          border: "1px solid #e4e7ec",
          borderRadius: 2.5,
          bgcolor: "#fff",
        }}
      >
        <Table>
          <TableHead sx={{ bgcolor: "#f8f9fb" }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Mã đơn hàng</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Học viên</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Thanh toán</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Tổng tiền</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Thời gian</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                Chi tiết
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredOrders.length > 0 ? (
              filteredOrders.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.trangThai] ?? {
                  label: "Không xác định",
                  color: "default" as const,
                };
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
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {order.chiTiet.length} khóa học
                      </Typography>
                      {order.maGiamGia && (
                        <Chip
                          label={`Mã: ${order.maGiamGia}`}
                          size="small"
                          variant="outlined"
                          sx={{ mt: 0.5, height: 20, fontSize: 11 }}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {PAYMENT_GATEWAY_LABELS[order.congThanhToan] ?? "Cổng thanh toán"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {order.maGiaoDich}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {formatVnd(order.tongThanhToan)}
                      </Typography>
                      {order.soTienGiam > 0 && (
                        <Typography variant="caption" color="success.main">
                          Giảm {formatVnd(order.soTienGiam)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={statusMeta.label}
                        color={statusMeta.color}
                        size="small"
                      />
                    </TableCell>
                    <TableCell sx={{ fontSize: 13, color: "#6a6f73" }}>
                      {formatDateTimeVi(order.ngayTao)}
                    </TableCell>
                    <TableCell align="right">
                      <Stack
                        direction="row"
                        spacing={0.5}
                        sx={{ justifyContent: "flex-end" }}
                      >
                        {order.trangThai === "ChoThanhToan" && (
                          <>
                            <Tooltip title="Duyệt đơn & Mở khóa học">
                              <IconButton
                                size="small"
                                color="success"
                                aria-label={`Duyệt đơn ${order.maDonHangCode}`}
                                onClick={() =>
                                  handleDecision(order, "DaThanhToan")
                                }
                              >
                                <ApproveIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Từ chối / Hủy đơn">
                              <IconButton
                                size="small"
                                color="error"
                                aria-label={`Hủy đơn ${order.maDonHangCode}`}
                                onClick={() => handleDecision(order, "DaHuy")}
                              >
                                <CancelIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                        <Tooltip title="Xem chi tiết đơn hàng">
                          <IconButton
                            size="small"
                            aria-label={`Xem đơn ${order.maDonHangCode}`}
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            <ViewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    Không tìm thấy đơn hàng nào phù hợp.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrderId(null)}
        maxWidth="md"
        fullWidth
      >
        {selectedOrder && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>
              Chi tiết đơn hàng {selectedOrder.maDonHangCode}
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2.5}>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Khách hàng
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {selectedOrder.tenKhachHang}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {selectedOrder.emailKhachHang}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Cổng thanh toán & Mã GD
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {selectedOrder.congThanhToan} • {selectedOrder.maGiaoDich}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTimeVi(selectedOrder.ngayTao)}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Trạng thái
                    </Typography>
                    <Box sx={{ mt: 0.5 }}>
                      <Chip
                        label={ORDER_STATUS_META[selectedOrder.trangThai].label}
                        color={ORDER_STATUS_META[selectedOrder.trangThai].color}
                        size="small"
                      />
                    </Box>
                  </Box>
                </Box>

                <Divider />

                <Table size="small">
                  <TableHead sx={{ bgcolor: "#f8f9fb" }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Giảng viên</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        Giá gốc
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        Giảm giá
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        Thành tiền
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedOrder.chiTiet.map((item) => (
                      <TableRow key={item.courseId}>
                        <TableCell sx={{ fontWeight: 600 }}>
                          {item.tenKhoaHoc}
                        </TableCell>
                        <TableCell>{item.giangVien}</TableCell>
                        <TableCell align="right">
                          {formatVnd(item.giaGoc)}
                        </TableCell>
                        <TableCell align="right">
                          -{formatVnd(item.soTienGiam)}
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>
                          {formatVnd(item.thanhTien)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <Stack spacing={0.75} sx={{ alignItems: "flex-end" }}>
                  <Typography variant="body2">
                    Tạm tính: <strong>{formatVnd(selectedOrder.tongTienGoc)}</strong>
                  </Typography>
                  <Typography variant="body2" color="success.main">
                    Giảm giá ({selectedOrder.maGiamGia ?? "Không có"}):{" "}
                    <strong>-{formatVnd(selectedOrder.soTienGiam)}</strong>
                  </Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                    Tổng thanh toán: {formatVnd(selectedOrder.tongThanhToan)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Phân bổ hoa hồng hiện tại ({store.settings.tyLeHoaHongNenTang}
                    % nền tảng):{" "}
                    {formatVnd(
                      Math.round(
                        (selectedOrder.tongThanhToan *
                          store.settings.tyLeHoaHongNenTang) /
                          100,
                      ),
                    )}
                  </Typography>
                </Stack>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
              <Button onClick={() => setSelectedOrderId(null)}>Đóng</Button>
              {selectedOrder.trangThai === "ChoThanhToan" && (
                <>
                  <Button
                    variant="outlined"
                    color="error"
                    startIcon={<CancelIcon />}
                    onClick={() => handleDecision(selectedOrder, "DaHuy")}
                  >
                    Từ chối / Hủy
                  </Button>
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<ApproveIcon />}
                    onClick={() => handleDecision(selectedOrder, "DaThanhToan")}
                  >
                    Duyệt đơn & Mở khóa học
                  </Button>
                </>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3200}
        onClose={() => setToast(null)}
        message={toast}
      />
    </Box>
  );
}
