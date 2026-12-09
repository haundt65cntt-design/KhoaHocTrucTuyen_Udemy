"use client";

import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  Paper,
  Slider,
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
  Typography,
} from "@mui/material";
import { Save as SaveIcon } from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import { useAdminShellContext } from "../../../components/admin-shell";
import { formatDateTimeVi } from "../../../lib/admin-helpers";
import {
  formatVnd,
  updateCommissionSettings,
  type AdminCommissionSettings,
} from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";

function SettingsForm({
  initialSettings,
  adminEmail,
  onSaved,
}: {
  initialSettings: AdminCommissionSettings;
  adminEmail: string;
  onSaved: (message: string) => void;
}) {
  const [platformRate, setPlatformRate] = useState(
    initialSettings.tyLeHoaHongNenTang,
  );
  const [referralFee, setReferralFee] = useState(
    initialSettings.tyLeHoaHongGioiThieu,
  );
  const [holdDays, setHoldDays] = useState(initialSettings.thoiGianGiuTienNgay);
  const [minPayout, setMinPayout] = useState(initialSettings.hanMucRutToiThieu);
  const [refundWindowDays, setRefundWindowDays] = useState(
    initialSettings.thoiHanHoanTienNgay,
  );
  const [autoSettle, setAutoSettle] = useState(
    initialSettings.tuDongDoiSoatCuoiThang,
  );
  const [policyNote, setPolicyNote] = useState(
    initialSettings.ghiChuChinhSach,
  );
  const [samplePrice, setSamplePrice] = useState(299000);
  const [validationError, setValidationError] = useState<string | null>(null);

  const instructorRate = 100 - platformRate;
  const samplePlatformFee = Math.round((samplePrice * platformRate) / 100);
  const sampleInstructorEarn = samplePrice - samplePlatformFee;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setValidationError(null);

    if (platformRate < 5 || platformRate > 70) {
      setValidationError("Tỷ lệ hoa hồng nền tảng cần nằm trong khoảng 5% – 70%.");
      return;
    }
    if (holdDays < 0 || holdDays > 60) {
      setValidationError("Số ngày giữ tiền đối soát hợp lệ từ 0 – 60 ngày.");
      return;
    }

    updateCommissionSettings({
      tyLeHoaHongNenTang: platformRate,
      tyLeHoaHongGioiThieu: referralFee,
      thoiGianGiuTienNgay: holdDays,
      hanMucRutToiThieu: minPayout,
      thoiHanHoanTienNgay: refundWindowDays,
      tuDongDoiSoatCuoiThang: autoSettle,
      ghiChuChinhSach: policyNote,
      nguoiCapNhat: adminEmail,
    });
    onSaved(`Đã lưu cấu hình hoa hồng (${platformRate}% nền tảng / ${instructorRate}% giảng viên).`);
  };

  return (
    <Box component="form" onSubmit={handleSubmit}>
      {validationError && (
        <Alert severity="error" sx={{ mb: 2.5 }}>
          {validationError}
        </Alert>
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1.35fr 1fr" },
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
            Thiết lập tỷ lệ chia sẻ doanh thu
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Điều chỉnh tỷ lệ hoa hồng nền tảng áp dụng cho các đơn hàng phát sinh mới.
          </Typography>

          <Box sx={{ mt: 3, mb: 2 }}>
            <Stack
              direction="row"
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                mb: 1,
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                Hoa hồng nền tảng: {platformRate}%
              </Typography>
              <Chip
                label={`Giảng viên nhận: ${instructorRate}%`}
                color="success"
                size="small"
              />
            </Stack>
            <Slider
              value={platformRate}
              min={5}
              max={70}
              step={1}
              valueLabelDisplay="auto"
              onChange={(_e, value) =>
                setPlatformRate(typeof value === "number" ? value : value[0])
              }
              sx={{ color: "#5624d0" }}
            />
          </Box>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{ mt: 2.5 }}
          >
            <TextField
              fullWidth
              type="number"
              label="Tỷ lệ hoa hồng nền tảng (%)"
              value={platformRate}
              onChange={(e) =>
                setPlatformRate(
                  Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                )
              }
            />
            <TextField
              fullWidth
              type="number"
              label="Phí kênh giảng viên tự giới thiệu (%)"
              value={referralFee}
              onChange={(e) =>
                setReferralFee(
                  Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                )
              }
            />
          </Stack>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{ mt: 2.5 }}
          >
            <TextField
              fullWidth
              type="number"
              label="Số ngày giữ tiền đối soát"
              value={holdDays}
              onChange={(e) => setHoldDays(Number(e.target.value) || 0)}
            />
            <TextField
              fullWidth
              type="number"
              label="Hạn mức rút tối thiểu (VNĐ)"
              value={minPayout}
              onChange={(e) => setMinPayout(Number(e.target.value) || 0)}
            />
            <TextField
              fullWidth
              type="number"
              label="Thời hạn hoàn tiền (Ngày)"
              value={refundWindowDays}
              onChange={(e) => setRefundWindowDays(Number(e.target.value) || 0)}
            />
          </Stack>

          <Box sx={{ mt: 2.5 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={autoSettle}
                  color="secondary"
                  onChange={(e) => setAutoSettle(e.target.checked)}
                />
              }
              label="Tự động chốt bảng đối soát thu nhập giảng viên vào cuối mỗi tháng"
            />
          </Box>

          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Ghi chú chính sách áp dụng"
            value={policyNote}
            onChange={(e) => setPolicyNote(e.target.value)}
            sx={{ mt: 2 }}
          />

          <Stack direction="row" sx={{ justifyContent: "flex-end", mt: 3 }}>
            <Button
              type="submit"
              variant="contained"
              startIcon={<SaveIcon />}
              sx={{
                textTransform: "none",
                fontWeight: 700,
                px: 3,
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
              }}
            >
              Lưu cấu hình hoa hồng
            </Button>
          </Stack>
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
              Mô phỏng chia sẻ doanh thu
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Kiểm tra số tiền phân bổ theo cấu hình đang chọn
            </Typography>

            <TextField
              fullWidth
              size="small"
              type="number"
              label="Giá khóa học mẫu (VNĐ)"
              value={samplePrice}
              onChange={(e) =>
                setSamplePrice(Math.max(0, Number(e.target.value) || 0))
              }
              sx={{ mt: 2.5, mb: 2.5 }}
            />

            <Stack spacing={1.5}>
              <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                <Typography variant="body2" color="text.secondary">
                  Giá thanh toán của học viên
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {formatVnd(samplePrice)}
                </Typography>
              </Stack>
              <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                <Typography variant="body2" color="text.secondary">
                  Hoa hồng nền tảng ({platformRate}%)
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 700, color: "#5624d0" }}
                >
                  {formatVnd(samplePlatformFee)}
                </Typography>
              </Stack>
              <Divider />
              <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  Thu nhập thực nhận của giảng viên ({instructorRate}%)
                </Typography>
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: 800, color: "#0f766e" }}
                >
                  {formatVnd(sampleInstructorEarn)}
                </Typography>
              </Stack>
            </Stack>
          </Box>

          <Alert severity="info" sx={{ mt: 3 }}>
            Sau khi lưu, tỷ lệ hoa hồng mới sẽ tự động cập nhật trên Dashboard, Báo cáo thống kê và Chi tiết đơn hàng.
          </Alert>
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
            Lịch sử thay đổi tỷ lệ hoa hồng
          </Typography>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: "#f8f9fb" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Thời gian</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Người cập nhật</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Tỷ lệ cũ</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Tỷ lệ mới</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Ghi chú</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {initialSettings.lichSuThayDoi.map((entry) => (
                <TableRow key={entry.id} hover>
                  <TableCell sx={{ fontSize: 13 }}>
                    {formatDateTimeVi(entry.ngayCapNhat)}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>
                    {entry.nguoiCapNhat}
                  </TableCell>
                  <TableCell>{entry.tyLeCu}%</TableCell>
                  <TableCell>
                    <Chip
                      label={`${entry.tyLeMoi}%`}
                      size="small"
                      color="primary"
                    />
                  </TableCell>
                  <TableCell sx={{ color: "#475467" }}>{entry.ghiChu}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}

export default function AdminSettingsPage() {
  const { adminEmail } = useAdminShellContext();
  const { store, error } = useAdminStore();
  const [toast, setToast] = useState<string | null>(null);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store) return null;

  return (
    <Box>
      <AdminPageHeader
        title="Cấu hình hoa hồng"
        subtitle="Thiết lập tỷ lệ chia sẻ doanh thu giữa nền tảng và giảng viên cùng các tham số đối soát thanh toán."
      />
      <SettingsForm
        key={`${store.settings.tyLeHoaHongNenTang}-${store.settings.lichSuThayDoi.length}`}
        initialSettings={store.settings}
        adminEmail={adminEmail}
        onSaved={setToast}
      />
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3500}
        onClose={() => setToast(null)}
        message={toast}
      />
    </Box>
  );
}
