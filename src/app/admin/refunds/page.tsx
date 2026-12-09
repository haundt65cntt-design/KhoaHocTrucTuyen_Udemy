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
  Divider,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import {
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import {
  formatDateTimeVi,
  REFUND_STATUS_META,
} from "../../../lib/admin-helpers";
import {
  formatVnd,
  processRefundRequest,
  type AdminRefundRecord,
  type AdminRefundStatus,
} from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";

export default function AdminRefundsPage() {
  const { store, error } = useAdminStore();
  const [tab, setTab] = useState<AdminRefundStatus | "ALL">("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeRefund, setActiveRefund] = useState<AdminRefundRecord | null>(
    null,
  );
  const [adminNote, setAdminNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const filteredRefunds = useMemo(() => {
    if (!store) return [];
    const normalized = searchTerm.trim().toLowerCase();
    return store.refunds.filter((refund) => {
      const matchesTab = tab === "ALL" || refund.trangThai === tab;
      const matchesQuery =
        !normalized ||
        refund.maDonHangCode.toLowerCase().includes(normalized) ||
        refund.tenHocVien.toLowerCase().includes(normalized) ||
        refund.tenKhoaHoc.toLowerCase().includes(normalized);
      return matchesTab && matchesQuery;
    });
  }, [store, tab, searchTerm]);

  const openProcessModal = (refund: AdminRefundRecord) => {
    setActiveRefund(refund);
    setAdminNote(refund.ghiChuQuanTri);
    setNoteError(null);
  };

  const handleDecision = (decision: "ThanhCong" | "TuChoi") => {
    if (!activeRefund) return;
    if (decision === "TuChoi" && !adminNote.trim()) {
      setNoteError("Vui lòng nhập ghi chú lý do khi từ chối hoàn tiền.");
      return;
    }
    processRefundRequest({
      refundId: activeRefund.id,
      trangThai: decision,
      ghiChuQuanTri:
        adminNote.trim() ||
        "Đã kiểm tra điều kiện hoàn tiền và xác nhận hoàn trả.",
    });
    setToast(
      decision === "ThanhCong"
        ? `Đã phê duyệt hoàn ${formatVnd(activeRefund.soTienHoan)} cho đơn ${activeRefund.maDonHangCode}.`
        : `Đã từ chối yêu cầu hoàn tiền đơn ${activeRefund.maDonHangCode}.`,
    );
    setActiveRefund(null);
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store) return null;

  const pendingCount = store.refunds.filter(
    (r) => r.trangThai === "ChoDuyet",
  ).length;
  const doneCount = store.refunds.filter(
    (r) => r.trangThai === "ThanhCong" || r.trangThai === "DaChapNhan",
  ).length;

  return (
    <Box>
      <AdminPageHeader
        title="Quản lý hoàn tiền"
        subtitle="Xem xét lý do yêu cầu hoàn tiền của học viên, đối soát chính sách hoàn trả và cập nhật trạng thái đơn hàng."
      />

      <Paper
        elevation={0}
        sx={{
          mb: 3,
          border: "1px solid #e4e7ec",
          borderRadius: 2.5,
          bgcolor: "#fff",
          overflow: "hidden",
        }}
      >
        <Tabs
          value={tab}
          onChange={(_e, next) => setTab(next as AdminRefundStatus | "ALL")}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 2, borderBottom: "1px solid #e4e7ec" }}
        >
          <Tab label={`Tất cả (${store.refunds.length})`} value="ALL" />
          <Tab label={`Chờ duyệt (${pendingCount})`} value="ChoDuyet" />
          <Tab label={`Đã hoàn tiền (${doneCount})`} value="ThanhCong" />
          <Tab label="Đã từ chối" value="TuChoi" />
        </Tabs>

        <Box sx={{ p: 2 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Tìm theo mã đơn hàng, học viên hoặc khóa học..."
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
        </Box>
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
              <TableCell sx={{ fontWeight: 700 }}>Khóa học & Lý do</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Số tiền hoàn</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Ngày yêu cầu</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                Xử lý
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredRefunds.length > 0 ? (
              filteredRefunds.map((refund) => {
                const statusMeta = REFUND_STATUS_META[refund.trangThai];
                return (
                  <TableRow key={refund.id} hover>
                    <TableCell sx={{ fontWeight: 700 }}>
                      {refund.maDonHangCode}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {refund.tenHocVien}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {refund.emailHocVien}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 340 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {refund.tenKhoaHoc}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        “{refund.lyDo}”
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>
                      {formatVnd(refund.soTienHoan)}
                    </TableCell>
                    <TableCell sx={{ fontSize: 13, color: "#6a6f73" }}>
                      {formatDateTimeVi(refund.ngayYeuCau)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={statusMeta.label}
                        color={statusMeta.color}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant={
                          refund.trangThai === "ChoDuyet"
                            ? "contained"
                            : "outlined"
                        }
                        onClick={() => openProcessModal(refund)}
                        sx={{
                          textTransform: "none",
                          fontWeight: 600,
                          ...(refund.trangThai === "ChoDuyet"
                            ? {
                                bgcolor: "#5624d0",
                                "&:hover": { bgcolor: "#401b9c" },
                              }
                            : {}),
                        }}
                      >
                        {refund.trangThai === "ChoDuyet"
                          ? "Xem & Xử lý"
                          : "Xem chi tiết"}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    Không có yêu cầu hoàn tiền nào phù hợp.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={Boolean(activeRefund)}
        onClose={() => setActiveRefund(null)}
        maxWidth="sm"
        fullWidth
      >
        {activeRefund && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>
              Xử lý yêu cầu hoàn tiền #{activeRefund.id}
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                {noteError && <Alert severity="error">{noteError}</Alert>}
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Đơn hàng & Học viên
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {activeRefund.maDonHangCode} — {activeRefund.tenHocVien} (
                    {activeRefund.emailHocVien})
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Khóa học yêu cầu hoàn tiền
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {activeRefund.tenKhoaHoc}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Lý do từ học viên
                  </Typography>
                  <Paper variant="outlined" sx={{ p: 1.5, mt: 0.5, bgcolor: "#f8f9fb" }}>
                    <Typography variant="body2">{activeRefund.lyDo}</Typography>
                  </Paper>
                </Box>
                <Divider />
                <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                  <Typography variant="body2">Số tiền hoàn dự kiến:</Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800, color: "#5624d0" }}>
                    {formatVnd(activeRefund.soTienHoan)}
                  </Typography>
                </Stack>
                <TextField
                  fullWidth
                  multiline
                  minRows={3}
                  label="Ghi chú quản trị"
                  placeholder="Nhập ghi chú đối soát hoặc lý do từ chối..."
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                />
                {activeRefund.ngayXuLy && (
                  <Typography variant="caption" color="text.secondary">
                    Đã xử lý lúc: {formatDateTimeVi(activeRefund.ngayXuLy)}
                  </Typography>
                )}
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
              <Button onClick={() => setActiveRefund(null)}>Đóng</Button>
              {activeRefund.trangThai === "ChoDuyet" && (
                <>
                  <Button
                    variant="outlined"
                    color="error"
                    startIcon={<RejectIcon />}
                    onClick={() => handleDecision("TuChoi")}
                  >
                    Từ chối
                  </Button>
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<ApproveIcon />}
                    onClick={() => handleDecision("ThanhCong")}
                  >
                    Chấp nhận hoàn tiền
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
