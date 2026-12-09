"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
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
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "PAUSED">(
    "ALL",
  );
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CouponFormState>(EMPTY_COUPON_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCouponRecord | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);

  const filteredCoupons = useMemo(() => {
    if (!store) return [];
    const normalized = searchTerm.trim().toUpperCase();
    return store.coupons.filter((coupon) => {
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && coupon.dangHoatDong) ||
        (statusFilter === "PAUSED" && !coupon.dangHoatDong);
      const matchesQuery =
        !normalized || coupon.maCode.toUpperCase().includes(normalized);
      return matchesStatus && matchesQuery;
    });
  }, [store, searchTerm, statusFilter]);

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

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    try {
      upsertCoupon({
        id: form.id,
        maCode: form.maCode,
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
      });
      setToast(
        form.id
          ? `Đã cập nhật mã ${form.maCode.toUpperCase()}.`
          : `Đã tạo mã giảm giá ${form.maCode.toUpperCase()}.`,
      );
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Không thể lưu mã giảm giá.",
      );
    }
  };

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    deleteCoupon(deleteTarget.id);
    setToast(`Đã xóa mã ${deleteTarget.maCode}.`);
    setDeleteTarget(null);
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store) return null;

  return (
    <Box>
      <AdminPageHeader
        title="Quản lý mã giảm giá"
        subtitle="Tạo mới, điều chỉnh hạn mức, bật tắt hiệu lực hoặc xóa mã khuyến mãi toàn hệ thống."
        action={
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
        }
      />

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
                      onChange={() => {
                        toggleCouponStatus(coupon.id);
                        setToast(
                          coupon.dangHoatDong
                            ? `Đã tạm tắt mã ${coupon.maCode}.`
                            : `Đã kích hoạt mã ${coupon.maCode}.`,
                        );
                      }}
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
            <Button onClick={() => setFormOpen(false)}>Hủy</Button>
            <Button
              type="submit"
              variant="contained"
              sx={{
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
              }}
            >
              {form.id ? "Lưu cập nhật" : "Tạo mã"}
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
          <Button onClick={() => setDeleteTarget(null)}>Hủy</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDeleteConfirm}
          >
            Xóa mã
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
