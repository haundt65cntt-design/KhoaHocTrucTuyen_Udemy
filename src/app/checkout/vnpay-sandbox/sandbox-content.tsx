"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  CalendarMonthOutlined as CalendarIcon,
  Close as CloseIcon,
  CreditCardOutlined as CardIcon,
  HelpOutlined as HelpIcon,
  PersonOutlined as PersonIcon,
  VpnKeyOutlined as KeyIcon,
} from "@mui/icons-material";
import { mockVnpayIpnApi } from "../../../services/payments-api";

const SUPPORTED_QR_BANKS = [
  { name: "Vietcombank", sub: "VCB Mobile Banking", color: "#006837" },
  { name: "AGRIBANK", sub: "E-Mobile Banking", color: "#9e1c24" },
  { name: "BIDV", sub: "BIDV Smart Banking", color: "#005baa" },
  { name: "VietinBank", sub: "iPay", color: "#0061a8" },
  { name: "VPBank", sub: "VPBank NEO", color: "#008749" },
  { name: "VCBPAY", sub: "VNPAY QR", color: "#0072bc" },
  { name: "SCB", sub: "Mobile Banking", color: "#1d4ed8" },
  { name: "ABBANK", sub: "AB Ditizen", color: "#047857" },
  { name: "SeABank", sub: "SeAMobile", color: "#b91c1c" },
  { name: "IVB", sub: "Mobile Banking", color: "#1e40af" },
  { name: "VIETBANK", sub: "Digital", color: "#1d4ed8" },
  { name: "EXIMBANK", sub: "EDigi", color: "#0284c7" },
  { name: "OCEANBANK", sub: "Easy Mobile", color: "#0369a1" },
  { name: "NAM A BANK", sub: "Open Banking", color: "#005baa" },
];

const formatVndPlain = (amount: number) =>
  `${Math.round(amount).toLocaleString("vi-VN")} VND`;

export default function VnpaySandboxContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawParams = useMemo(() => {
    const obj: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      obj[key] = value;
    });
    return obj;
  }, [searchParams]);

  const bankCode =
    rawParams.vnp_BankCode && rawParams.vnp_BankCode !== "VNPAYQR"
      ? rawParams.vnp_BankCode
      : "NCB";
  const amount =
    rawParams.vnp_Amount !== undefined
      ? Math.round((Number(rawParams.vnp_Amount) || 0) / 100)
      : Number(rawParams.amount) || 350000;
  const txnRef = rawParams.vnp_TxnRef || rawParams.maGiaoDich || "";
  const orderCode = rawParams.maDonHangCode || rawParams.orderId || "";
  const orderInfo =
    rawParams.vnp_OrderInfo ||
    rawParams.orderInfo ||
    "Thanh toán khóa học Udemy";

  const [locale, setLocale] = useState<"vn" | "en">(
    rawParams.vnp_Locale === "en" ? "en" : "vn",
  );
  const [showNotice, setShowNotice] = useState(true);
  const [showQrGuide, setShowQrGuide] = useState(false);
  const [step, setStep] = useState<"card" | "otp">("card");

  const [cardNumber, setCardNumber] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [cardOwner, setCardOwner] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleVerifyCardStep = () => {
    setError("");
    const digits = cardNumber.replace(/\s+/g, "");
    if (digits.length < 12 || !/^\d+$/.test(digits)) {
      setError(
        "Vui lòng nhập số thẻ hợp lệ (Thẻ test NCB: 9704198526191432198).",
      );
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(issueDate.trim())) {
      setError("Vui lòng nhập ngày phát hành theo định dạng MM/YY (ví dụ: 07/15).");
      return;
    }
    if (!cardOwner.trim()) {
      setError("Vui lòng nhập tên chủ thẻ không dấu (ví dụ: NGUYEN VAN A).");
      return;
    }
    setStep("otp");
  };

  const completeTransaction = async (outcome: "success" | "cancel") => {
    setError("");
    if (outcome === "success" && step === "otp") {
      if (!otpCode.trim()) {
        setError("Vui lòng nhập mật khẩu OTP (mã test: 123456).");
        return;
      }
    }

    setIsProcessing(true);
    try {
      // Nếu có chữ ký HMAC cục bộ từ /api/vnpay/create-payment
      if (rawParams.vnp_SecureHash) {
        const res = await fetch("/api/vnpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rawParams,
            outcome,
            bankCode,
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
        return;
      }

      // Nếu đi từ luồng Backend Thành viên 4 (?maGiaoDich=...)
      if (rawParams.maGiaoDich) {
        if (outcome === "success") {
          await mockVnpayIpnApi({
            maGiaoDich: rawParams.maGiaoDich,
            success: true,
          }).catch(() => {});
        }
        const qs = new URLSearchParams({
          maGiaoDich: rawParams.maGiaoDich,
          ...(orderCode ? { maDonHangCode: orderCode } : {}),
          responseCode: outcome === "success" ? "00" : "24",
          success: outcome === "success" ? "true" : "false",
        });
        router.push(`/payment/result?${qs.toString()}`);
        return;
      }

      // Fallback xem trực tiếp trang sandbox
      router.push(
        outcome === "success"
          ? `/payment/result?responseCode=00&success=true`
          : `/checkout`,
      );
    } catch {
      setError("Lỗi kết nối máy chủ xác nhận VNPAY.");
      setIsProcessing(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#f5f7fa",
        py: { xs: 2, md: 3.5 },
        px: 1.5,
      }}
    >
      <Container maxWidth="md" disableGutters sx={{ maxWidth: "820px !important" }}>
        {/* Header logo VNPAY-QR & cờ ngôn ngữ */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 1.5,
            px: 1,
          }}
        >
          <Box sx={{ lineHeight: 1.05 }}>
            <Typography
              sx={{
                fontSize: 10,
                fontWeight: 700,
                color: "#64748b",
                letterSpacing: 0.4,
              }}
            >
              CỔNG THANH TOÁN
            </Typography>
            <Typography
              sx={{
                fontSize: 22,
                fontWeight: 900,
                letterSpacing: -0.4,
              }}
            >
              <Box component="span" sx={{ color: "#e31e24" }}>
                VN
              </Box>
              <Box component="span" sx={{ color: "#005baa" }}>
                PAY
              </Box>
              <Box
                component="span"
                sx={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: "#e31e24",
                  verticalAlign: "super",
                  ml: 0.25,
                }}
              >
                QR
              </Box>
            </Typography>
          </Box>

          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
            <Button
              size="small"
              onClick={() => setLocale("vn")}
              sx={{
                minWidth: 28,
                p: 0.25,
                border: locale === "vn" ? "2px solid #0071c2" : "1px solid #cbd5e1",
                borderRadius: 0.5,
                bgcolor: "#da251d",
                color: "#ff0",
                fontSize: 11,
                fontWeight: 800,
                lineHeight: 1.3,
              }}
              aria-label="Tiếng Việt"
            >
              VN
            </Button>
            <Button
              size="small"
              onClick={() => setLocale("en")}
              sx={{
                minWidth: 28,
                p: 0.25,
                border: locale === "en" ? "2px solid #0071c2" : "1px solid #cbd5e1",
                borderRadius: 0.5,
                bgcolor: "#012169",
                color: "#fff",
                fontSize: 11,
                fontWeight: 800,
                lineHeight: 1.3,
              }}
              aria-label="English"
            >
              EN
            </Button>
          </Stack>
        </Box>

        {/* Card chính */}
        <Paper
          elevation={0}
          sx={{
            border: "1px solid #e2e8f0",
            borderRadius: 1.5,
            bgcolor: "#fff",
            p: { xs: 2, sm: 3 },
          }}
        >
          {/* Thanh cảnh báo xanh nhạt */}
          {showNotice && (
            <Box
              sx={{
                bgcolor: "#d8edf8",
                color: "#31708f",
                borderRadius: 1,
                px: 2,
                py: 1.1,
                mb: 2.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  flex: 1,
                  textAlign: "center",
                  fontSize: 12.5,
                  fontWeight: 500,
                }}
              >
                {locale === "en"
                  ? "Please do not close your browser until you receive the transaction result on the website. Thank you!"
                  : "Quý khách vui lòng không tắt trình duyệt cho đến khi nhận được kết quả giao dịch trên website. Xin cảm ơn!"}
              </Typography>
              <IconButton
                size="small"
                aria-label="Đóng thông báo"
                onClick={() => setShowNotice(false)}
                sx={{ color: "#64748b", p: 0.25 }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>
          )}

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {step === "card" ? (
            <>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", md: "0.9fr 1.1fr" },
                  gap: { xs: 3, md: 4 },
                  alignItems: "start",
                }}
              >
                {/* CỘT TRÁI: VNPAY-QR */}
                <Stack spacing={1.25} sx={{ alignItems: "center", textAlign: "center" }}>
                  <Typography sx={{ fontSize: 17, fontWeight: 500, color: "#1e293b" }}>
                    Ứng dụng mobile quét mã QR
                  </Typography>

                  <Box
                    sx={{
                      border: "1px solid #d1d5db",
                      borderRadius: 1,
                      p: 1.5,
                      bgcolor: "#fff",
                      width: 210,
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: 18,
                        fontWeight: 900,
                        letterSpacing: -0.3,
                        mb: 0.75,
                      }}
                    >
                      <Box component="span" sx={{ color: "#e31e24" }}>
                        VN
                      </Box>
                      <Box component="span" sx={{ color: "#005baa" }}>
                        PAY
                      </Box>
                      <Box
                        component="span"
                        sx={{ fontSize: 10, color: "#e31e24", verticalAlign: "super" }}
                      >
                        QR
                      </Box>
                    </Typography>

                    <Box
                      sx={{
                        display: "inline-flex",
                        p: 0.5,
                        border: "2px solid #005baa",
                        borderRadius: 1,
                      }}
                    >
                      <svg width="144" height="144" viewBox="0 0 29 29" aria-label="Mã QR VNPAY">
                        <rect width="29" height="29" fill="#fff" />
                        <rect x="1" y="1" width="7" height="7" fill="none" stroke="#111827" strokeWidth="1.5" />
                        <rect x="3" y="3" width="3" height="3" fill="#111827" />
                        <rect x="21" y="1" width="7" height="7" fill="none" stroke="#111827" strokeWidth="1.5" />
                        <rect x="23" y="3" width="3" height="3" fill="#111827" />
                        <rect x="1" y="21" width="7" height="7" fill="none" stroke="#111827" strokeWidth="1.5" />
                        <rect x="3" y="23" width="3" height="3" fill="#111827" />
                        <path
                          fill="#111827"
                          d="M10 2h2v2h-2zm4 0h3v2h-3zm-4 4h2v3h-2zm4 1h2v2h-2zm3-1h2v3h-2zm-9 4h3v2H8zm5 0h2v2h-2zm4 0h3v2h-3zm5 0h2v3h-2zM2 12h3v2H2zm5 1h2v3H7zm4 0h3v2h-3zm5 1h2v2h-2zm4-1h2v2h-2zm4 1h3v2h-3zM2 16h2v2H2zm4 1h3v2H6zm5-1h2v3h-2zm4 1h2v2h-2zm4 0h3v2h-3zm5-1h2v2h-2zM10 21h2v2h-2zm4 0h3v2h-3zm5 1h2v2h-2zm4-1h3v2h-3zM10 25h3v2h-3zm5 0h2v2h-2zm4 1h3v1h-3zm4-1h2v2h-2z"
                        />
                      </svg>
                    </Box>

                    <Typography
                      sx={{
                        mt: 0.75,
                        fontSize: 13,
                        fontWeight: 700,
                        fontStyle: "italic",
                        color: "#005baa",
                      }}
                    >
                      Scan to Pay
                    </Typography>
                  </Box>

                  <Typography variant="body2" sx={{ color: "#334155", mt: 0.5 }}>
                    {orderInfo}
                  </Typography>
                  <Typography sx={{ fontSize: 22, fontWeight: 700, color: "#111827" }}>
                    {formatVndPlain(amount)}
                  </Typography>
                  {txnRef && (
                    <Typography variant="caption" color="text.secondary">
                      Mã GD: {txnRef}
                    </Typography>
                  )}

                  <Button
                    size="small"
                    variant="text"
                    onClick={() => setShowQrGuide((prev) => !prev)}
                    sx={{ textTransform: "none", color: "#0071c2", fontSize: 12.5 }}
                  >
                    Hướng dẫn thanh toán?
                  </Button>
                  {showQrGuide && (
                    <Alert severity="info" sx={{ textAlign: "left", fontSize: 12 }}>
                      Thẻ test NCB Sandbox: Số thẻ <strong>9704198526191432198</strong> · Ngày PH <strong>07/15</strong> · Tên <strong>NGUYEN VAN A</strong> · OTP <strong>123456</strong>.
                      {rawParams.gatewayUrl && (
                        <Box sx={{ mt: 1 }}>
                          <a
                            href={rawParams.gatewayUrl}
                            style={{ color: "#005baa", fontWeight: 700, textDecoration: "underline" }}
                          >
                            Mở cổng VNPay Sandbox chính thức →
                          </a>
                        </Box>
                      )}
                    </Alert>
                  )}
                </Stack>

                {/* CỘT PHẢI: THANH TOÁN QUA NGÂN HÀNG NCB */}
                <Stack spacing={1.5}>
                  <Stack
                    direction="row"
                    sx={{ justifyContent: "space-between", alignItems: "center" }}
                  >
                    <Typography sx={{ fontSize: 18, fontWeight: 500, color: "#1e293b" }}>
                      Thanh toán qua Ngân hàng {bankCode}
                    </Typography>
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => {
                        setCardNumber("9704198526191432198");
                        setIssueDate("07/15");
                        setCardOwner("NGUYEN VAN A");
                        setOtpCode("123456");
                        setError("");
                      }}
                      sx={{
                        textTransform: "none",
                        fontSize: 11.5,
                        color: "#0071c2",
                        p: 0,
                        minWidth: "auto",
                      }}
                    >
                      Điền nhanh thẻ test
                    </Button>
                  </Stack>

                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Số thẻ"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    autoComplete="off"
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <CardIcon fontSize="small" sx={{ color: "#94a3b8" }} />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end">
                            <Box
                              sx={{
                                px: 1,
                                py: 0.25,
                                borderRadius: 0.5,
                                border: "1px solid #cbd5e1",
                                bgcolor: "#f8fafc",
                                fontSize: 11,
                                fontWeight: 800,
                                color: "#005baa",
                              }}
                            >
                              {bankCode}
                            </Box>
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  <Box>
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="MM/YY"
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      autoComplete="off"
                      slotProps={{
                        input: {
                          startAdornment: (
                            <InputAdornment position="start">
                              <CalendarIcon fontSize="small" sx={{ color: "#94a3b8" }} />
                            </InputAdornment>
                          ),
                          endAdornment: (
                            <InputAdornment position="end">
                              <CalendarIcon fontSize="small" sx={{ color: "#94a3b8" }} />
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 0.5,
                        color: "#64748b",
                        mt: 0.5,
                      }}
                    >
                      <HelpIcon sx={{ fontSize: 13 }} /> Ngày phát hành
                    </Typography>
                  </Box>

                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Tên chủ thẻ (không dấu)"
                    value={cardOwner}
                    onChange={(e) => setCardOwner(e.target.value.toUpperCase())}
                    autoComplete="off"
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <PersonIcon fontSize="small" sx={{ color: "#94a3b8" }} />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                    <Typography variant="caption" sx={{ color: "#0071c2" }}>
                      Điều kiện sử dụng dịch vụ
                    </Typography>
                    <Tooltip title="Nhập thông tin thẻ ATM nội địa hoặc thẻ test NCB (9704198526191432198 · 07/15 · NGUYEN VAN A) để xác thực OTP.">
                      <HelpIcon sx={{ fontSize: 15, color: "#0071c2", cursor: "pointer" }} />
                    </Tooltip>
                  </Stack>

                  <Button
                    fullWidth
                    variant="contained"
                    disabled={isProcessing}
                    onClick={handleVerifyCardStep}
                    sx={{
                      bgcolor: "#0077cc",
                      "&:hover": { bgcolor: "#005fa3" },
                      py: 1.15,
                      fontWeight: 700,
                      boxShadow: "none",
                      borderRadius: 1,
                    }}
                  >
                    XÁC THỰC
                  </Button>

                  <Divider sx={{ fontSize: 12, color: "#64748b", fontStyle: "italic" }}>
                    Hoặc
                  </Divider>

                  <Button
                    fullWidth
                    variant="contained"
                    disabled={isProcessing}
                    onClick={() => void completeTransaction("cancel")}
                    sx={{
                      bgcolor: "#e5e7eb",
                      color: "#334155",
                      "&:hover": { bgcolor: "#d1d5db" },
                      py: 1.15,
                      fontWeight: 700,
                      boxShadow: "none",
                      borderRadius: 1,
                    }}
                  >
                    HỦY
                  </Button>
                </Stack>
              </Box>

              {/* Danh sách ngân hàng hỗ trợ VNPAY-QR */}
              <Box sx={{ mt: 4, pt: 2.5, borderTop: "1px solid #f1f5f9" }}>
                <Typography variant="body2" sx={{ color: "#475569", mb: 1.5 }}>
                  Sử dụng Ứng dụng hỗ trợ{" "}
                  <Box component="span" sx={{ color: "#005baa", fontWeight: 700 }}>
                    VNPAY
                  </Box>
                  <Box component="span" sx={{ color: "#e31e24", fontWeight: 700 }}>
                    QR
                  </Box>
                </Typography>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(105px, 1fr))",
                    gap: 1,
                  }}
                >
                  {SUPPORTED_QR_BANKS.map((bank) => (
                    <Box
                      key={bank.name}
                      sx={{
                        border: "1px solid #f1f5f9",
                        borderRadius: 0.75,
                        px: 1,
                        py: 0.75,
                        textAlign: "center",
                        bgcolor: "#fafbfc",
                      }}
                    >
                      <Typography
                        sx={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: bank.color,
                          lineHeight: 1.2,
                        }}
                      >
                        {bank.name}
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: 9,
                          color: "#64748b",
                          lineHeight: 1.2,
                        }}
                      >
                        {bank.sub}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            </>
          ) : (
            /* BƯỚC 2: XÁC THỰC OTP */
            <Stack
              spacing={2}
              sx={{
                maxWidth: 400,
                mx: "auto",
                py: 1.5,
                alignItems: "center",
                textAlign: "center",
              }}
            >
              <Typography sx={{ fontSize: 19, fontWeight: 600, color: "#1e293b" }}>
                Xác thực OTP
              </Typography>
              <Typography variant="body2" sx={{ color: "#475569", lineHeight: 1.5 }}>
                OTP đã được gửi về số điện thoại đăng ký. Quý khách vui lòng nhập OTP để tiếp tục thực hiện GD
              </Typography>

              <TextField
                fullWidth
                size="small"
                placeholder="Nhập mã OTP (123456)"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                autoComplete="off"
                slotProps={{
                  htmlInput: {
                    style: {
                      textAlign: "center",
                      fontWeight: 600,
                      letterSpacing: 1.5,
                    },
                  },
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <KeyIcon fontSize="small" sx={{ color: "#94a3b8" }} />
                      </InputAdornment>
                    ),
                  },
                }}
              />

              <Box
                sx={{
                  px: 1.75,
                  py: 0.5,
                  borderRadius: 1,
                  border: "1px solid #e2e8f0",
                  fontWeight: 900,
                  fontSize: 16,
                  color: "#005baa",
                  letterSpacing: 1,
                }}
              >
                {bankCode}
              </Box>

              <Button
                fullWidth
                variant="contained"
                disabled={isProcessing}
                onClick={() => void completeTransaction("success")}
                sx={{
                  bgcolor: "#0077cc",
                  "&:hover": { bgcolor: "#005fa3" },
                  py: 1.15,
                  fontWeight: 700,
                  boxShadow: "none",
                  borderRadius: 1,
                }}
              >
                {isProcessing ? "ĐANG XỬ LÝ..." : "THANH TOÁN"}
              </Button>

              <Divider flexItem sx={{ fontSize: 12, color: "#64748b", fontStyle: "italic" }}>
                Hoặc
              </Divider>

              <Button
                fullWidth
                variant="contained"
                disabled={isProcessing}
                onClick={() => void completeTransaction("cancel")}
                sx={{
                  bgcolor: "#e5e7eb",
                  color: "#334155",
                  "&:hover": { bgcolor: "#d1d5db" },
                  py: 1.15,
                  fontWeight: 700,
                  boxShadow: "none",
                  borderRadius: 1,
                }}
              >
                HỦY
              </Button>
            </Stack>
          )}
        </Paper>

        {/* Footer VNPAY */}
        <Stack spacing={1} sx={{ alignItems: "center", mt: 2 }}>
          <Typography variant="caption" sx={{ color: "#64748b" }}>
            Phát triển bởi VNPAY © 2021
          </Typography>
          <Stack direction="row" spacing={1}>
            <Box
              sx={{
                px: 1.25,
                py: 0.4,
                borderRadius: 0.5,
                bgcolor: "#005baa",
                color: "#fff",
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              GlobalSign SECURE
            </Box>
            <Box
              sx={{
                px: 1.25,
                py: 0.4,
                borderRadius: 0.5,
                bgcolor: "#1e293b",
                color: "#f59e0b",
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              PCI DSS COMPLIANT
            </Box>
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
