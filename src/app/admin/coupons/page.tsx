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
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Switch,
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
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import {
  deleteCoupon,
  formatVnd,
  toggleCouponStatus,
  upsertCoupon,
  type AdminCouponRecord,
  type AdminCouponType,
} from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import {
  createAdminCouponApi,
  deleteAdminCouponApi,
  getAdminCouponsApi,
  updateAdminCouponApi,
  type BackendAdminCoupon,
} from "../../../services/payments-api";

function toDateInputValue(raw: string | null | undefined, fallback: string) {
  if (!raw) return fallback;
  return raw.slice(0, 10);
}

function mapBackendCoupon(item: BackendAdminCoupon): AdminCouponRecord {
  return {
    id: item.maGiamGia,
    maCode: item.maCode,
    loaiGiamGia: item.loaiGiamGia === "TienMat" ? "TienMat" : "PhanTram",
    giaTriGiam: Number(item.giaTriGiam) || 0,
    giamToiDa:
      item.giamToiDa !== null && item.giamToiDa !== undefined
        ? Number(item.giamToiDa)
        : null,
    donHangToiThieu: Number(item.donHangToiThieu ?? 0) || 0,
    soLuongSuDung:
      item.soLuongSuDung !== null && item.soLuongSuDung !== undefined
        ? Number(item.soLuongSuDung)
        : null,
    soLanDaSuDung: Number(item.soLanDaSuDung ?? 0) || 0,
    ngayBatDau: toDateInputValue(item.ngayBatDau, "2026-12-01"),
    ngayKetThuc: toDateInputValue(item.ngayKetThuc, "2026-12-31"),
    dangHoatDong: Boolean(item.dangHoatDong),
  };
}

type CouponFormState = {
  id?: number;
  maCode: string;
  loaiGiamGia: AdminCouponType;
  giaTriGiam: string;
  giamToiDa: string;
  donHangToiThieu: string;
  soLuongSuDung: string;
  ngayBatDau: string;
  ngayKetThuc: string;
  dangHoatDong: boolean;
};

const EMPTY_COUPON_FORM: CouponFormState = {
  maCode: "",
  loaiGiamGia: "PhanTram",
  giaTriGiam: "15",
  giamToiDa: "150000",
  donHangToiThieu: "200000",
  soLuongSuDung: "100",
  ngayBatDau: "2026-12-01",
  ngayKetThuc: "2026-12-31",
  dangHoatDong: true,
};

export default function AdminCouponsPage() {
  const { store, error } = useAdminStore();
  const [backendCoupons, setBackendCoupons] = useState<AdminCouponRecord[]>([]);
  const [hasLoadedBackend, setHasLoadedBackend] = useState(false);
  const [isLoadingBackend, setIsLoadingBackend] = useState(true);
  const [backendError, setBackendError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "PAUSED">(
    "ALL",
  );
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CouponFormState>(EMPTY_COUPON_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminCouponRecord | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadBackendCoupons = useCallback(async () => {
    setIsLoadingBackend(true);
    setBackendError("");
    try {
      const res = await getAdminCouponsApi(1, 50);
      setBackendCoupons((res.items ?? []).map(mapBackendCoupon));
      setHasLoadedBackend(true);
    } catch (err) {
      setBackendError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể tải danh sách mã giảm giá từ máy chủ.",
        ),
      );
    } finally {
      setIsLoadingBackend(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBackendCoupons();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadBackendCoupons]);

  const couponsSource = useMemo(() => {
    if (hasLoadedBackend) {
      return backendCoupons;
    }
    return store?.coupons ?? [];
  }, [backendCoupons, hasLoadedBackend, store?.coupons]);

  const filteredCoupons = useMemo(() => {
    const normalized = searchTerm.trim().toUpperCase();
    return couponsSource.filter((coupon) => {
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && coupon.dangHoatDong) ||
        (statusFilter === "PAUSED" && !coupon.dangHoatDong);
      const matchesQuery =
        !normalized || coupon.maCode.toUpperCase().includes(normalized);
      return matchesStatus && matchesQuery;
    });
  }, [couponsSource, searchTerm, statusFilter]);

  const openCreate = () => {
    setForm(EMPTY_COUPON_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (coupon: AdminCouponRecord) => {
    setForm({
      id: coupon.id,
      maCode: coupon.maCode,
      loaiGiamGia: coupon.loaiGiamGia,
      giaTriGiam: String(coupon.giaTriGiam),
      giamToiDa: coupon.giamToiDa === null ? "" : String(coupon.giamToiDa),
      donHangToiThieu: String(coupon.donHangToiThieu),
      soLuongSuDung:
        coupon.soLuongSuDung === null ? "" : String(coupon.soLuongSuDung),
      ngayBatDau: coupon.ngayBatDau,
      ngayKetThuc: coupon.ngayKetThuc,
      dangHoatDong: coupon.dangHoatDong,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const maCode = form.maCode.trim().toUpperCase();
    if (!maCode) {
      setFormError("Vui lòng nhập mã code giảm giá.");
      return;
    }

    const payload = {
      maCode,
      loaiGiamGia: form.loaiGiamGia,
      giaTriGiam: Number(form.giaTriGiam) || 0,
      giamToiDa: form.giamToiDa.trim() ? Number(form.giamToiDa) : null,
      donHangToiThieu: Number(form.donHangToiThieu) || 0,
      soLuongSuDung: form.soLuongSuDung.trim()
        ? Number(form.soLuongSuDung)
        : null,
      ngayBatDau: form.ngayBatDau,
      ngayKetThuc: form.ngayKetThuc,
      dangHoatDong: form.dangHoatDong,
    };

    setIsSaving(true);
    try {
      if (form.id) {
        const updated = await updateAdminCouponApi(form.id, payload);
        const mapped = mapBackendCoupon(updated);
        setBackendCoupons((prev) =>
          prev.map((c) => (c.id === mapped.id ? mapped : c)),
        );
        try {
          upsertCoupon({ ...payload, id: form.id });
        } catch {
          // Bỏ qua lỗi sync store cục bộ
        }
        setToast(`Đã cập nhật mã ${mapped.maCode}.`);
      } else {
        const created = await createAdminCouponApi(payload);
        const mapped = mapBackendCoupon(created);
        setBackendCoupons((prev) => [mapped, ...prev]);
        setHasLoadedBackend(true);
        try {
          upsertCoupon(payload);
        } catch {
          // Bỏ qua lỗi sync store cục bộ
        }
        setToast(`Đã tạo mã giảm giá ${mapped.maCode}.`);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(
        getFriendlyApiErrorMessage(err, "Không thể lưu mã giảm giá lên máy chủ."),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (coupon: AdminCouponRecord) => {
    const nextStatus = !coupon.dangHoatDong;
    try {
      const updated = await updateAdminCouponApi(coupon.id, {
        dangHoatDong: nextStatus,
      });
      const mapped = mapBackendCoupon(updated);
      setBackendCoupons((prev) =>
        prev.map((c) => (c.id === mapped.id ? mapped : c)),
      );
      toggleCouponStatus(coupon.id);
      setToast(
        nextStatus
          ? `Đã kích hoạt mã ${coupon.maCode}.`
          : `Đã tạm tắt mã ${coupon.maCode}.`,
      );
    } catch (err) {
      setBackendError(
        getFriendlyApiErrorMessage(
          err,
          `Không thể cập nhật trạng thái mã ${coupon.maCode}.`,
        ),
      );
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteAdminCouponApi(deleteTarget.id);
      setBackendCoupons((prev) =>
        prev.filter((c) => c.id !== deleteTarget.id),
      );
      deleteCoupon(deleteTarget.id);
      setToast(`Đã xóa mã ${deleteTarget.maCode}.`);
      setDeleteTarget(null);
    } catch (err) {
      setBackendError(
        getFriendlyApiErrorMessage(
          err,
          `Không thể xóa mã ${deleteTarget.maCode}.`,
        ),
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store && isLoadingBackend) return null;

  return (
    <Box>
      <AdminPageHeader
        title="Quản lý mã giảm giá"
        subtitle="Tạo mới, điều chỉnh hạn mức, bật tắt hiệu lực hoặc xóa mã khuyến mãi trực tiếp trên Backend."
        action={
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            {isLoadingBackend && <CircularProgress size={18} />}
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              disabled={isLoadingBackend}
              onClick={() => void loadBackendCoupons()}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Làm mới
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={openCreate}
              sx={{
                textTransform: "none",
                fontWeight: 700,
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
              }}
            >
              Tạo mã giảm giá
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
            placeholder="Tìm theo mã code (ví dụ: UDEMY10, WELCOME50K)..."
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
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "PAUSED")
            }
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="ALL">Tất cả trạng thái</MenuItem>
            <MenuItem value="ACTIVE">Đang hoạt động</MenuItem>
            <MenuItem value="PAUSED">Đang tạm tắt</MenuItem>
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
              <TableCell sx={{ fontWeight: 700 }}>Mã Code</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Mức giảm</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Đơn tối thiểu</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Lượt sử dụng</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Thời gian hiệu lực</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Hoạt động</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                Thao tác
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredCoupons.length > 0 ? (
              filteredCoupons.map((coupon) => (
                <TableRow key={coupon.id} hover>
                  <TableCell>
                    <Chip
                      label={coupon.maCode}
                      size="small"
                      sx={{
                        fontFamily: "monospace",
                        fontWeight: 700,
                        bgcolor: "#f3f0ff",
                        color: "#5624d0",
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {coupon.loaiGiamGia === "PhanTram"
                        ? `Giảm ${coupon.giaTriGiam}%`
                        : `Giảm ${formatVnd(coupon.giaTriGiam)}`}
                    </Typography>
                    {coupon.giamToiDa !== null && (
                      <Typography variant="caption" color="text.secondary">
                        Tối đa {formatVnd(coupon.giamToiDa)}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    {coupon.donHangToiThieu > 0
                      ? formatVnd(coupon.donHangToiThieu)
                      : "Không giới hạn"}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {coupon.soLanDaSuDung} /{" "}
                      {coupon.soLuongSuDung ?? "Không giới hạn"}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ fontSize: 13, color: "#475467" }}>
                    {coupon.ngayBatDau} → {coupon.ngayKetThuc}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={coupon.dangHoatDong}
                      color="secondary"
                      aria-label={`Bật tắt ${coupon.maCode}`}
                      onChange={() => void handleToggleStatus(coupon)}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Stack
                      direction="row"
                      spacing={0.5}
                      sx={{ justifyContent: "flex-end" }}
                    >
                      <Tooltip title="Chỉnh sửa">
                        <IconButton
                          size="small"
                          color="primary"
                          aria-label={`Sửa ${coupon.maCode}`}
                          onClick={() => openEdit(coupon)}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Xóa mã">
                        <IconButton
                          size="small"
                          color="error"
                          aria-label={`Xóa ${coupon.maCode}`}
                          onClick={() => setDeleteTarget(coupon)}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    Không có mã giảm giá nào phù hợp.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <Box component="form" onSubmit={handleSubmit}>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {form.id ? "Cập nhật mã giảm giá" : "Tạo mã giảm giá mới"}
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2.25} sx={{ pt: 0.5 }}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField
                required
                fullWidth
                label="Mã giảm giá (Code)"
                value={form.maCode}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    maCode: e.target.value.toUpperCase(),
                  }))
                }
              />
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  select
                  fullWidth
                  label="Loại giảm giá"
                  value={form.loaiGiamGia}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      loaiGiamGia: e.target.value as AdminCouponType,
                    }))
                  }
                >
                  <MenuItem value="PhanTram">Theo phần trăm (%)</MenuItem>
                  <MenuItem value="TienMat">Số tiền cố định (VNĐ)</MenuItem>
                </TextField>
                <TextField
                  required
                  fullWidth
                  type="number"
                  label={
                    form.loaiGiamGia === "PhanTram"
                      ? "Phần trăm giảm (%)"
                      : "Số tiền giảm (VNĐ)"
                  }
                  value={form.giaTriGiam}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, giaTriGiam: e.target.value }))
                  }
                />
              </Stack>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  fullWidth
                  type="number"
                  label="Giảm tối đa (VNĐ)"
                  helperText="Để trống nếu không giới hạn"
                  value={form.giamToiDa}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, giamToiDa: e.target.value }))
                  }
                />
                <TextField
                  fullWidth
                  type="number"
                  label="Đơn hàng tối thiểu (VNĐ)"
                  value={form.donHangToiThieu}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, donHangToiThieu: e.target.value }))
                  }
                />
              </Stack>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  fullWidth
                  type="number"
                  label="Tổng lượt sử dụng tối đa"
                  helperText="Để trống nếu không giới hạn"
                  value={form.soLuongSuDung}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, soLuongSuDung: e.target.value }))
                  }
                />
                <TextField
                  required
                  fullWidth
                  type="date"
                  label="Ngày bắt đầu"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={form.ngayBatDau}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, ngayBatDau: e.target.value }))
                  }
                />
                <TextField
                  required
                  fullWidth
                  type="date"
                  label="Ngày kết thúc"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={form.ngayKetThuc}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, ngayKetThuc: e.target.value }))
                  }
                />
              </Stack>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setFormOpen(false)} disabled={isSaving}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={isSaving}
              sx={{
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
              }}
            >
              {isSaving
                ? "Đang lưu..."
                : form.id
                  ? "Lưu cập nhật"
                  : "Tạo mã"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Xóa mã giảm giá</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Bạn có chắc chắn muốn xóa mã <strong>{deleteTarget?.maCode}</strong>
            ?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
            Hủy
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={isDeleting}
            onClick={() => void handleDeleteConfirm()}
          >
            {isDeleting ? "Đang xóa..." : "Xóa mã"}
          </Button>
        </DialogActions>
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
