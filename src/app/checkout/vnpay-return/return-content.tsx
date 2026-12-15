"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ErrorRoundedIcon from "@mui/icons-material/ErrorRounded";
import { readStudentStore, setStudentOrderStatus } from "../../../lib/student-store";

type VerifyResponse = {
  validSignature: boolean;
  success: boolean;
  responseCode: string;
  message: string;
  txnRef: string;
  transactionNo: string;
  bankCode: string;
  amount: number;
};

export default function VnpayReturnContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const [status, setStatus] = useState<"verifying" | "failed">("verifying");
  const [errorMessage, setErrorMessage] = useState("");
  const [responseCode, setResponseCode] = useState("");

  useEffect(() => {
    let isMounted = true;

    if (!queryString) {
      return;
    }

    fetch(`/api/vnpay/verify?${queryString}`)
      .then((res) => res.json())
      .then((data: VerifyResponse) => {
        if (!isMounted) return;

        if (data.success && data.txnRef) {
          const paymentRef = data.transactionNo
            ? `VNPAY-${data.transactionNo}`
            : `VNPAY-${data.txnRef}`;
          const updated = setStudentOrderStatus(
            data.txnRef,
            "approved",
            paymentRef,
          );
          const matchedOrder =
            updated?.orders.find((o) => o.id === data.txnRef) ??
            readStudentStore().orders.find((o) => o.id === data.txnRef);
          const nextParams = new URLSearchParams({
            orderId: data.txnRef,
            paymentIntent: paymentRef,
            email: matchedOrder?.buyerEmail ?? "",
          });
          router.replace(`/checkout/success?${nextParams.toString()}`);
          return;
        }

        if (data.txnRef) {
          setStudentOrderStatus(data.txnRef, "rejected");
        }
        setResponseCode(data.responseCode || "99");
        setErrorMessage(
          data.message || "Giao dịch thanh toán VNPAY không thành công.",
        );
        setStatus("failed");
      })
      .catch(() => {
        if (!isMounted) return;
        setErrorMessage("Không thể xác minh chữ ký giao dịch từ máy chủ.");
        setStatus("failed");
      });

    return () => {
      isMounted = false;
    };
  }, [queryString, router]);

  if (!queryString) {
    return (
      <Alert severity="warning">
        Thiếu tham số phản hồi từ cổng thanh toán VNPAY.{" "}
        <Link href="/cart">Quay lại giỏ hàng</Link>.
      </Alert>
    );
  }

  if (status === "verifying") {
    return (
      <Paper
        elevation={0}
        sx={{
          p: 4,
          border: "1px solid #d1d7dc",
          borderRadius: 2,
          maxWidth: 560,
        }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <CircularProgress size={26} sx={{ color: "#5624d0" }} />
          <Typography variant="body1" sx={{ fontWeight: 600 }}>
            Đang xác thực kết quả thanh toán VNPAY và mở khóa học...
          </Typography>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper
      elevation={0}
      sx={{
        p: 4,
        border: "1px solid #d1d7dc",
        borderRadius: 2,
        maxWidth: 620,
      }}
    >
      <Stack spacing={2.5}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <ErrorRoundedIcon color="error" sx={{ fontSize: 36 }} />
          <div>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Thanh toán VNPAY chưa hoàn tất
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Mã phản hồi VNPAY: {responseCode}
            </Typography>
          </div>
        </Stack>

        <Alert severity="error">{errorMessage}</Alert>

        <Stack direction="row" spacing={1.5}>
          <Button
            component={Link}
            href="/cart"
            variant="contained"
            sx={{
              textTransform: "none",
              fontWeight: 700,
              bgcolor: "#5624d0",
              "&:hover": { bgcolor: "#401b9c" },
            }}
          >
            Thử thanh toán lại
          </Button>
          <Button
            component={Link}
            href="/courses"
            variant="outlined"
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            Xem danh sách khóa học
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
