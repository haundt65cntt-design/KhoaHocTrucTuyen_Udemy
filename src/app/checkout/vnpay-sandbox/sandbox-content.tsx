"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import LockIcon from "@mui/icons-material/Lock";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import CreditCardIcon from "@mui/icons-material/CreditCard";

const formatVnd = (amount: number) =>
  `${Math.round(amount).toLocaleString("vi-VN")} ₫`;

export default function VnpaySandboxContent() {
  const searchParams = useSearchParams();
  const rawParams = useMemo(() => {
    const obj: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      obj[key] = value;
    });
    return obj;
  }, [searchParams]);

  const initialTab = rawParams.vnp_BankCode === "VNPAYQR" ? "qr" : "atm";
  const [tab, setTab] = useState<"atm" | "qr">(initialTab);
  const [bankCode, setBankCode] = useState(
    rawParams.vnp_BankCode && rawParams.vnp_BankCode !== "VNPAYQR"
      ? rawParams.vnp_BankCode
      : "NCB",
  );
  const [cardNumber, setCardNumber] = useState("");
  const [cardOwner, setCardOwner] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const amount = Math.round((Number(rawParams.vnp_Amount) || 0) / 100);
  const txnRef = rawParams.vnp_TxnRef || "";
  const orderInfo = rawParams.vnp_OrderInfo || "Thanh toán đơn hàng Udemy";

  const completeVnpay = async (
    outcome: "success" | "cancel" | "insufficient_funds",
  ) => {
    setError("");

    if (outcome === "success" && tab === "atm") {
      const digits = cardNumber.replace(/\s+/g, "");
      if (digits.length < 12 || !/^\d+$/.test(digits)) {
        setError(
          "Vui lòng nhập số thẻ ATM nội địa hợp lệ (thẻ test NCB: 9704198526191432198).",
        );
        return;
      }
      if (!cardOwner.trim()) {
        setError("Vui lòng nhập tên chủ thẻ (ví dụ: NGUYEN VAN A).");
        return;
      }
      if (!issueDate.trim()) {
        setError("Vui lòng nhập ngày phát hành (ví dụ: 07/15).");
        return;
      }
      if (!otpCode.trim()) {
        setError("Vui lòng nhập mã OTP xác thực (ví dụ: 123456).");
        return;
      }
    }

    setIsProcessing(true);
    try {
      const res = await fetch("/api/vnpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawParams,
          outcome,
          bankCode: tab === "qr" ? "VNPAYQR" : bankCode,
        }),
      });
      const data = (await res.json()) as {
        redirectUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.redirectUrl) {
        setError(data.error || "Không thể xác nhận giao dịch VNPAY.");
        setIsProcessing(false);
        return;
      }
      window.location.assign(data.redirectUrl);
    } catch {
      setError("Lỗi kết nối máy chủ xác nhận VNPAY.");
      setIsProcessing(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f2f5f9", py: 5 }}>
      <Container maxWidth="md">
        <Paper
          elevation={0}
          sx={{
            border: "1px solid #dbe2ea",
            borderRadius: 2,
            overflow: "hidden",
            bgcolor: "#fff",
          }}
        >
          <Box
            sx={{
              px: 3,
              py: 2,
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              bgcolor: "#fff",
            }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
              <Box
                sx={{
                  px: 1.25,
                  py: 0.5,
                  borderRadius: 1,
                  background: "linear-gradient(90deg, #005baa 55%, #ed1c24 55%)",
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 15,
                  letterSpacing: 0.5,
                }}
              >
                VNPAY
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#005baa" }}>
                Cổng thanh toán Sandbox VNPAY
              </Typography>
            </Stack>
            <Chip
              icon={<LockIcon sx={{ fontSize: 15 }} />}
              label="HMAC-SHA512"
              size="small"
              color="primary"
              variant="outlined"
            />
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "0.95fr 1.25fr" },
            }}
          >
            <Box
              sx={{
                p: 3,
                bgcolor: "#f8fafc",
                borderRight: { md: "1px solid #e2e8f0" },
                borderBottom: { xs: "1px solid #e2e8f0", md: 0 },
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#475569", mb: 2 }}>
                THÔNG TIN ĐƠN HÀNG
              </Typography>
              <Stack spacing={1.5}>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Mã đơn hàng (vnp_TxnRef)
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {txnRef}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Nội dung thanh toán
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {orderInfo}
                  </Typography>
                </Box>
                <Divider />
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Số tiền thanh toán
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: "#005baa" }}>
                    {formatVnd(amount)}
                  </Typography>
                </Box>
              </Stack>

              <Alert severity="info" sx={{ mt: 3, fontSize: 12 }}>
                <strong>Thẻ test chuẩn VNPAY Sandbox:</strong>
                <br />
                Ngân hàng: <code>NCB</code>
                <br />
                Số thẻ: <code>9704198526191432198</code>
                <br />
                Tên: <code>NGUYEN VAN A</code> · Ngày PH: <code>07/15</code> · OTP: <code>123456</code>
              </Alert>
            </Box>

            <Box sx={{ p: 3 }}>
              <Tabs
                value={tab}
                onChange={(_e, val) => {
                  setTab(val as "atm" | "qr");
                  setError("");
                }}
                sx={{ mb: 2.5, borderBottom: "1px solid #e2e8f0" }}
              >
                <Tab
                  icon={<CreditCardIcon fontSize="small" />}
                  iconPosition="start"
                  label="Thẻ ATM nội địa"
                  value="atm"
                />
                <Tab
                  icon={<QrCode2Icon fontSize="small" />}
                  iconPosition="start"
                  label="VNPAY-QR"
                  value="qr"
                />
              </Tabs>

              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              {tab === "atm" ? (
                <Stack spacing={2}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Ngân hàng phát hành"
                    value={bankCode}
                    onChange={(e) => setBankCode(e.target.value)}
                  >
                    <MenuItem value="NCB">Ngân hàng NCB (Test Sandbox)</MenuItem>
                    <MenuItem value="VIETCOMBANK">Vietcombank</MenuItem>
                    <MenuItem value="TECHCOMBANK">Techcombank</MenuItem>
                    <MenuItem value="MBBANK">MB Bank</MenuItem>
                    <MenuItem value="BIDV">BIDV</MenuItem>
                  </TextField>

                  <TextField
                    fullWidth
                    size="small"
                    label="Số thẻ ATM"
                    placeholder="9704198526191432198"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    autoComplete="off"
                  />

                  <TextField
                    fullWidth
                    size="small"
                    label="Tên chủ thẻ (không dấu)"
                    placeholder="NGUYEN VAN A"
                    value={cardOwner}
                    onChange={(e) => setCardOwner(e.target.value.toUpperCase())}
                    autoComplete="off"
                  />

                  <Stack direction="row" spacing={2}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Ngày phát hành (MM/YY)"
                      placeholder="07/15"
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      autoComplete="off"
                    />
                    <TextField
                      fullWidth
                      size="small"
                      label="Mã OTP"
                      placeholder="123456"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      autoComplete="off"
                    />
                  </Stack>
                </Stack>
              ) : (
                <Stack spacing={2} sx={{ alignItems: "center", py: 2 }}>
                  <Box
                    sx={{
                      p: 2,
                      border: "1px solid #cbd5e1",
                      borderRadius: 2,
                      bgcolor: "#fff",
                    }}
                  >
                    <svg width="160" height="160" viewBox="0 0 29 29" aria-label="Mã QR VNPAY">
                      <rect width="29" height="29" fill="#fff" />
                      <rect x="1" y="1" width="7" height="7" fill="none" stroke="#005baa" strokeWidth="1.5" />
                      <rect x="3" y="3" width="3" height="3" fill="#ed1c24" />
                      <rect x="21" y="1" width="7" height="7" fill="none" stroke="#005baa" strokeWidth="1.5" />
                      <rect x="23" y="3" width="3" height="3" fill="#ed1c24" />
                      <rect x="1" y="21" width="7" height="7" fill="none" stroke="#005baa" strokeWidth="1.5" />
                      <rect x="3" y="23" width="3" height="3" fill="#ed1c24" />
                      <path
                        fill="#0f172a"
                        d="M10 2h2v2h-2zm4 0h3v2h-3zm-4 4h2v3h-2zm4 1h2v2h-2zm3-1h2v3h-2zm-9 4h3v2H8zm5 0h2v2h-2zm4 0h3v2h-3zm5 0h2v3h-2zM2 12h3v2H2zm5 1h2v3H7zm4 0h3v2h-3zm5 1h2v2h-2zm4-1h2v2h-2zm4 1h3v2h-3zM2 16h2v2H2zm4 1h3v2H6zm5-1h2v3h-2zm4 1h2v2h-2zm4 0h3v2h-3zm5-1h2v2h-2zM10 21h2v2h-2zm4 0h3v2h-3zm5 1h2v2h-2zm4-1h3v2h-3zM10 25h3v2h-3zm5 0h2v2h-2zm4 1h3v1h-3zm4-1h2v2h-2z"
                      />
                    </svg>
                  </Box>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ textAlign: "center" }}
                  >
                    Quét mã QR bằng ứng dụng Ngân hàng hoặc Ví VNPAY để thanh toán {formatVnd(amount)}.
                  </Typography>
                </Stack>
              )}

              <Stack spacing={1.25} sx={{ mt: 3 }}>
                <Button
                  fullWidth
                  size="large"
                  variant="contained"
                  disabled={isProcessing}
                  onClick={() => completeVnpay("success")}
                  sx={{
                    fontWeight: 700,
                    textTransform: "none",
                    bgcolor: "#005baa",
                    "&:hover": { bgcolor: "#004785" },
                  }}
                >
                  {isProcessing ? "Đang xác thực VNPAY..." : "Xác nhận thanh toán"}
                </Button>
                <Stack direction="row" spacing={1}>
                  <Button
                    fullWidth
                    size="small"
                    variant="outlined"
                    color="warning"
                    disabled={isProcessing}
                    onClick={() => completeVnpay("insufficient_funds")}
                    sx={{ textTransform: "none" }}
                  >
                    Thử lỗi số dư (Mã 51)
                  </Button>
                  <Button
                    fullWidth
                    size="small"
                    variant="outlined"
                    color="error"
                    disabled={isProcessing}
                    onClick={() => completeVnpay("cancel")}
                    sx={{ textTransform: "none" }}
                  >
                    Hủy thanh toán (Mã 24)
                  </Button>
                </Stack>
              </Stack>
            </Box>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
