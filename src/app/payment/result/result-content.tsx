"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  CheckCircle as CheckCircleIcon,
  ErrorOutlined as ErrorOutlineIcon,
  HourglassTop as HourglassTopIcon,
  PlayArrow as PlayArrowIcon,
  Refresh as RefreshIcon,
} from "@mui/icons-material";
import { setStudentOrderStatus } from "../../../lib/student-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import {
  getPaymentStatusApi,
  mockVnpayIpnApi,
  type PaymentStatusResponse,
} from "../../../services/payments-api";
import {
  VNPAY_PENDING_STORAGE_KEY,
  type PendingVnpayStorage,
} from "../../checkout/checkout-content";

const formatPrice = (amount: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);

export default function PaymentResultContent() {
  const searchParams = useSearchParams();
  const auth = useAuthSession();

  const queryMaGiaoDich =
    searchParams.get("maGiaoDich") ||
    searchParams.get("vnp_TxnRef") ||
    searchParams.get("txnRef") ||
    "";
  const queryOrderCode =
    searchParams.get("maDonHangCode") || searchParams.get("orderCode") || "";
  const queryResponseCode =
    searchParams.get("responseCode") ||
    searchParams.get("vnp_ResponseCode") ||
    "";
  const querySuccess = searchParams.get("success");
  const queryStatus = searchParams.get("status") || "";
  const queryMessage = searchParams.get("message") || "";

  const [pendingStorage] = useState<PendingVnpayStorage | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(VNPAY_PENDING_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as PendingVnpayStorage) : null;
    } catch {
      return null;
    }
  });

  const maGiaoDich = queryMaGiaoDich || pendingStorage?.maGiaoDich || "";

  const [isLoading, setIsLoading] = useState(Boolean(maGiaoDich));
  const [statusData, setStatusData] = useState<PaymentStatusResponse | null>(
    null,
  );
  const [apiError, setApiError] = useState("");
  const [isMockingIpn, setIsMockingIpn] = useState(false);
  const [mockInfo, setMockInfo] = useState("");

  const syncLocalApproved = useCallback(
    (ref: string) => {
      if (pendingStorage?.localOrderId) {
        setStudentOrderStatus(pendingStorage.localOrderId, "approved", ref);
      }
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(VNPAY_PENDING_STORAGE_KEY);
      }
    },
    [pendingStorage],
  );

  const fetchPaymentStatus = useCallback(async () => {
    if (!maGiaoDich) {
      setIsLoading(false);
      return;
    }
    if (auth.status === "signed-out") {
      setIsLoading(false);
      return;
    }
    if (auth.status === "loading") {
      return;
    }

    setIsLoading(true);
    setApiError("");
    try {
      const data = await getPaymentStatusApi(maGiaoDich);
      setStatusData(data);

      const payStatus =
        data.trangThaiThanhToan ||
        data.trangThai ||
        data.thanhToan?.trangThai ||
        "";
      const orderStatus =
        data.trangThaiDonHang || data.donHang?.trangThai || "";

      if (payStatus === "ThanhCong" || orderStatus === "DaThanhToan") {
        syncLocalApproved(maGiaoDich);
      }
    } catch (err) {
      setApiError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể kiểm tra trạng thái giao dịch từ máy chủ.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [auth.status, maGiaoDich, syncLocalApproved]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPaymentStatus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchPaymentStatus]);

  const handleMockIpnConfirm = async () => {
    if (!maGiaoDich) return;
    setIsMockingIpn(true);
    setApiError("");
    setMockInfo("");
    try {
      const res = await mockVnpayIpnApi({
        maGiaoDich,
        success: true,
      });
      setMockInfo(res.message || "Đã kích hoạt Mock IPN thành công.");
      await fetchPaymentStatus();
    } catch (err) {
      setApiError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể gọi Mock IPN (kiểm tra ENABLE_VNPAY_MOCK=true trên Backend).",
        ),
      );
    } finally {
      setIsMockingIpn(false);
    }
  };

  const payStatus =
    statusData?.trangThaiThanhToan ||
    statusData?.trangThai ||
    statusData?.thanhToan?.trangThai ||
    "";
  const orderStatus =
    statusData?.trangThaiDonHang || statusData?.donHang?.trangThai || "";
  const orderCode =
    statusData?.donHang?.maDonHangCode ||
    queryOrderCode ||
    pendingStorage?.maDonHangCode ||
    "";
  const amount =
    statusData?.soTien ??
    statusData?.thanhToan?.soTien ??
    statusData?.donHang?.tongThanhToan ??
    pendingStorage?.total ??
    0;

  const isConfirmedPaid =
    payStatus === "ThanhCong" || orderStatus === "DaThanhToan";
  const isReturnFailed =
    payStatus === "ThatBai" ||
    querySuccess === "false" ||
    queryStatus === "failed" ||
    queryStatus === "invalid_signature" ||
    (queryResponseCode !== "" && queryResponseCode !== "00");
  const isReturnSuccessful =
    querySuccess === "true" ||
    queryStatus === "success" ||
    queryResponseCode === "00";

  useEffect(() => {
    if (
      !maGiaoDich ||
      auth.status !== "signed-in" ||
      isConfirmedPaid ||
      isReturnFailed ||
      !isReturnSuccessful
    ) {
      return;
    }

    let cancelled = false;
    let attempts = 0;
    const pollId = window.setInterval(() => {
      attempts += 1;
      if (cancelled || attempts > 5) {
        window.clearInterval(pollId);
        return;
      }
      void fetchPaymentStatus();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [
    auth.status,
    fetchPaymentStatus,
    isConfirmedPaid,
    isReturnFailed,
    isReturnSuccessful,
    maGiaoDich,
  ]);

  if (isLoading && !statusData) {
    return (
      <Paper
        elevation={0}
        sx={{
          p: 4,
          maxWidth: 720,
          border: "1px solid #d1d7dc",
          borderRadius: 2,
          bgcolor: "#fff",
        }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <CircularProgress size={26} />
          <Typography>
            Đang xác nhận trạng thái thanh toán VNPay từ máy chủ...
          </Typography>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 3, sm: 4 },
        maxWidth: 740,
        border: "1px solid #d1d7dc",
        borderRadius: 2,
        bgcolor: "#fff",
      }}
    >
      <Stack spacing={2.5}>
        {isConfirmedPaid ? (
          <>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <CheckCircleIcon sx={{ fontSize: 40, color: "#16a34a" }} />
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, color: "#1c1d1f" }}>
                  Thanh toán VNPay thành công!
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Đơn hàng đã chuyển sang trạng thái Đã thanh toán và khóa học đã được mở.
                </Typography>
              </Box>
            </Stack>
            <Alert severity="success">
              {queryMessage ||
                "Giao dịch đã được Backend xác nhận thành công. Bạn có thể vào học ngay."}
            </Alert>
          </>
        ) : isReturnFailed ? (
          <>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <ErrorOutlineIcon sx={{ fontSize: 40, color: "#dc2626" }} />
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, color: "#1c1d1f" }}>
                  Thanh toán VNPay chưa thành công
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Giao dịch đã bị hủy, sai chữ ký hoặc chưa hoàn tất trên cổng VNPay.
                </Typography>
              </Box>
            </Stack>
            <Alert severity="error">
              {queryMessage ||
                (queryResponseCode
                  ? `Mã phản hồi VNPay: ${queryResponseCode}.`
                  : "Giao dịch không thành công. Vui lòng thử lại.")}
            </Alert>
          </>
        ) : (
          <>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <HourglassTopIcon sx={{ fontSize: 40, color: "#d97706" }} />
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, color: "#1c1d1f" }}>
                  {isReturnSuccessful
                    ? "Đã nhận kết quả VNPay — Đang chờ xác nhận IPN"
                    : "Đang chờ xác nhận thanh toán VNPay"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {orderStatus
                    ? `Trạng thái đơn hàng hiện tại: ${orderStatus}`
                    : "Hệ thống đang chờ webhook IPN xác nhận giao dịch."}
                </Typography>
              </Box>
            </Stack>
            <Alert severity="info">
              {queryMessage ||
                "Nếu đang kiểm thử ở môi trường Localhost (VNPay Sandbox không gọi được IPN về localhost), bạn có thể bấm nút \"Xác nhận hoàn tất (Mock IPN Dev)\" bên dưới."}
            </Alert>
          </>
        )}

        {mockInfo && <Alert severity="success">{mockInfo}</Alert>}
        {apiError && <Alert severity="warning">{apiError}</Alert>}

        {auth.status === "signed-out" && maGiaoDich && (
          <Alert severity="warning">
            Vui lòng{" "}
            <Link
              href={`/login?redirect=${encodeURIComponent(
                `/payment/result?maGiaoDich=${encodeURIComponent(maGiaoDich)}`,
              )}`}
              style={{ fontWeight: 700, textDecoration: "underline" }}
            >
              đăng nhập
            </Link>{" "}
            để hệ thống truy vấn trạng thái đơn hàng từ Backend.
          </Alert>
        )}

        <Divider />

        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
          {maGiaoDich && (
            <Chip
              label={`Mã giao dịch: ${maGiaoDich}`}
              variant="outlined"
              size="small"
            />
          )}
          {orderCode && (
            <Chip
              label={`Mã đơn hàng: ${orderCode}`}
              variant="outlined"
              size="small"
            />
          )}
          {amount > 0 && (
            <Chip
              label={`Số tiền: ${formatPrice(amount)}`}
              variant="outlined"
              size="small"
            />
          )}
          {orderStatus && (
            <Chip
              label={`Đơn hàng: ${orderStatus}`}
              color={orderStatus === "DaThanhToan" ? "success" : "warning"}
              size="small"
            />
          )}
          {payStatus && (
            <Chip
              label={`Thanh toán: ${payStatus}`}
              color={payStatus === "ThanhCong" ? "success" : "default"}
              size="small"
            />
          )}
        </Stack>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
          {isConfirmedPaid ? (
            <Button
              component={Link}
              href="/my-courses?checkout=success"
              variant="contained"
              startIcon={<PlayArrowIcon />}
              sx={{
                bgcolor: "#5624d0",
                "&:hover": { bgcolor: "#401b9c" },
                textTransform: "none",
                fontWeight: 700,
              }}
            >
              Vào Khóa học của tôi
            </Button>
          ) : (
            <>
              {maGiaoDich && auth.status === "signed-in" && (
                <>
                  <Button
                    variant="outlined"
                    startIcon={<RefreshIcon />}
                    disabled={isLoading}
                    onClick={() => void fetchPaymentStatus()}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    {isLoading ? "Đang kiểm tra..." : "Kiểm tra lại trạng thái"}
                  </Button>
                  {!isReturnFailed && (
                    <Button
                      variant="contained"
                      disabled={isMockingIpn}
                      onClick={() => void handleMockIpnConfirm()}
                      sx={{
                        bgcolor: "#005baa",
                        "&:hover": { bgcolor: "#004785" },
                        textTransform: "none",
                        fontWeight: 700,
                      }}
                    >
                      {isMockingIpn
                        ? "Đang xác nhận IPN..."
                        : "Xác nhận hoàn tất (Mock IPN Dev)"}
                    </Button>
                  )}
                </>
              )}
              <Button
                component={Link}
                href="/checkout"
                variant="outlined"
                sx={{ textTransform: "none", fontWeight: 600 }}
              >
                Quay lại thanh toán
              </Button>
            </>
          )}

          <Button
            component={Link}
            href="/courses"
            variant="text"
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            Khám phá thêm khóa học
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
