"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { useLanguage } from "../../../i18n/language-provider";
import { useCatalogCourses } from "../../../lib/use-catalog-courses";
import { useStudentStore } from "../../../lib/use-student-store";

const formatPrice = (amount: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);

export default function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const { store } = useStudentStore();
  const courses = useCatalogCourses();

  const orderId = searchParams.get("orderId") || "";
  const paymentIntent = searchParams.get("paymentIntent") || "";
  const receiptEmail = searchParams.get("email") || "";

  const order = store?.orders.find((item) => item.id === orderId);
  const purchasedCourses = (order?.courseIds ?? [])
    .map((id) => courses.find((course) => course.id === id))
    .filter((course): course is (typeof courses)[number] => Boolean(course));

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 3, sm: 4 },
        border: "1px solid #d1d7dc",
        borderRadius: 2,
        bgcolor: "#fff",
        maxWidth: 760,
      }}
    >
      <Stack spacing={2.5}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <CheckCircleIcon sx={{ fontSize: 40, color: "#16a34a" }} />
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: "#1c1d1f" }}>
              Giao dịch thanh toán thành công!
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Khóa học đã được mở khóa trong tài khoản của bạn.
            </Typography>
          </Box>
        </Stack>

        <Alert severity="success">
          {receiptEmail
            ? `Hóa đơn và thông báo xác nhận đã được ghi nhận cho email ${receiptEmail}.`
            : "Đơn hàng đã được xác nhận thanh toán thành công qua Stripe."}
        </Alert>

        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ flexWrap: "wrap" }}
        >
          {orderId && (
            <Chip label={`Mã đơn hàng: ${orderId.toUpperCase()}`} variant="outlined" />
          )}
          {paymentIntent && (
            <Chip
              label={`Mã giao dịch: ${paymentIntent}`}
              color="primary"
              variant="outlined"
            />
          )}
          {order && (
            <Chip
              label={`Đã thanh toán: ${formatPrice(order.total)}`}
              color="success"
            />
          )}
        </Stack>

        {purchasedCourses.length > 0 && (
          <>
            <Divider />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Khóa học đã mở khóa ({purchasedCourses.length})
            </Typography>
            <Stack spacing={1.5}>
              {purchasedCourses.map((course) => (
                <Paper
                  key={course.id}
                  variant="outlined"
                  sx={{
                    p: 2,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography variant="body1" sx={{ fontWeight: 700 }}>
                      {t(course.titleKey)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Giảng viên: {course.instructor}
                    </Typography>
                  </Box>
                  <Button
                    component={Link}
                    href={`/learn/${course.id}`}
                    variant="contained"
                    startIcon={<PlayArrowIcon />}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      bgcolor: "#5624d0",
                      "&:hover": { bgcolor: "#401b9c" },
                    }}
                  >
                    Bắt đầu học ngay
                  </Button>
                </Paper>
              ))}
            </Stack>
          </>
        )}

        <Divider />

        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
          <Button
            component={Link}
            href="/my-courses"
            variant="contained"
            sx={{
              textTransform: "none",
              fontWeight: 700,
              bgcolor: "#1c1d1f",
              "&:hover": { bgcolor: "#323539" },
            }}
          >
            Đi tới Khóa học của tôi
          </Button>
          <Button
            component={Link}
            href="/courses"
            variant="outlined"
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            Khám phá thêm khóa học
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
