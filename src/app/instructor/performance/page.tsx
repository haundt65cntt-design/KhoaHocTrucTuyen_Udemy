"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Box,
  Button,
  Chip,
  Container,
  Divider,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Add as AddIcon,
  Download as DownloadIcon,
  PeopleOutlined as PeopleIcon,
  ShowChart as ChartIcon,
  StarRounded as StarIcon,
  TrendingUp as RevenueIcon,
} from "@mui/icons-material";
import { useLanguage } from "../../../i18n/language-provider";
import {
  downloadCsvFile,
  formatDateTimeVi,
  mergeOrdersWithStudentStore,
  mergeReviewsWithStudentStore,
  ORDER_STATUS_META,
} from "../../../lib/admin-helpers";
import {
  formatVnd,
  type AdminOrderItem,
  type AdminOrderRecord,
  type AdminReviewRecord,
} from "../../../lib/admin-store";
import { categoryMessages } from "../../../lib/course-catalog";
import { readAllStudentStores } from "../../../lib/student-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import {
  useCatalogCourses,
  useStoredInstructorCourses,
} from "../../../lib/use-catalog-courses";
import { useStudentStore } from "../../../lib/use-student-store";

type TimeRange = "7d" | "30d" | "12m" | "all";
type ChartMetric = "revenue" | "enrollments";

interface InstructorOrderRow {
  orderId: string;
  orderCode: string;
  buyerName: string;
  buyerEmail: string;
  createdAt: string;
  status: AdminOrderRecord["trangThai"];
  courseId: number;
  courseTitle: string;
  grossAmount: number;
  netAmount: number;
}

interface TimeBucket {
  key: string;
  label: string;
  revenue: number;
  enrollments: number;
}

const TIME_RANGE_LABELS: Record<TimeRange, string> = {
  "7d": "7 ngày qua",
  "30d": "30 ngày qua",
  "12m": "12 tháng qua",
  all: "Tất cả thời gian",
};

function getRangeCutoffMs(range: TimeRange, referenceNowMs: number): number {
  const dayMs = 24 * 60 * 60 * 1000;
  if (range === "7d") return referenceNowMs - 7 * dayMs;
  if (range === "30d") return referenceNowMs - 30 * dayMs;
  if (range === "12m") return referenceNowMs - 365 * dayMs;
  return 0;
}

export default function PerformancePage() {
  const { t } = useLanguage();
  const { user } = useAuthSession();
  const { store: adminStore } = useAdminStore();
  const { store: currentStudentStore } = useStudentStore();
  const catalogCourses = useCatalogCourses();
  const storedInstructorCourses = useStoredInstructorCourses();

  const [selectedCourseId, setSelectedCourseId] = useState<string>("all");
  const [timeRange, setTimeRange] = useState<TimeRange>("all");
  const [chartMetric, setChartMetric] = useState<ChartMetric>("revenue");
  const [showReportDetails, setShowReportDetails] = useState(false);
  const [referenceNowMs] = useState(() => Date.now());
  const reportSectionRef = useRef<HTMLDivElement | null>(null);

  const commissionRate = adminStore?.settings.tyLeHoaHongNenTang ?? 30;
  const instructorShareRatio = Math.max(0, 100 - commissionRate) / 100;

  // Khóa học thuộc giảng viên đang đăng nhập
  const myCourses = useMemo(() => {
    if (!user) return [];
    const normalizedUserName = user.name.trim().toLowerCase();
    const ownedIds = new Set(
      storedInstructorCourses
        .filter((item) => item.ownerId === user.id)
        .map((item) => Number(item.id)),
    );

    return catalogCourses.filter((course) => {
      if (ownedIds.has(course.id)) return true;
      return (
        normalizedUserName.length > 0 &&
        course.instructor.trim().toLowerCase() === normalizedUserName
      );
    });
  }, [catalogCourses, storedInstructorCourses, user]);

  const myCourseMap = useMemo(() => {
    const map = new Map<number, (typeof myCourses)[number]>();
    myCourses.forEach((course) => map.set(course.id, course));
    return map;
  }, [myCourses]);

  // Tổng hợp toàn bộ đơn hàng và đánh giá từ AdminStore + các StudentStore trên trình duyệt
  const { allOrders, allReviews } = useMemo(() => {
    const baseOrders = adminStore?.orders ?? [];
    const baseReviews = adminStore?.reviews ?? [];
    const studentStores = readAllStudentStores();

    // Bảo đảm có cả currentStudentStore nếu đang thay đổi
    const allStores = currentStudentStore
      ? [currentStudentStore, ...studentStores]
      : studentStores;

    let mergedOrders = baseOrders;
    let mergedReviews = baseReviews;
    allStores.forEach((st) => {
      mergedOrders = mergeOrdersWithStudentStore(
        mergedOrders,
        st,
        null,
        catalogCourses,
      );
      mergedReviews = mergeReviewsWithStudentStore(
        mergedReviews,
        st,
        catalogCourses,
      );
    });

    return {
      allOrders: mergedOrders,
      allReviews: mergedReviews,
    };
  }, [adminStore, catalogCourses, currentStudentStore]);

  // Lọc các dòng chi tiết đơn hàng thuộc khóa học của giảng viên
  const instructorOrderRows = useMemo<InstructorOrderRow[]>(() => {
    if (!user) return [];
    const normalizedName = user.name.trim().toLowerCase();
    const cutoffMs = getRangeCutoffMs(timeRange, referenceNowMs);
    const rows: InstructorOrderRow[] = [];

    const matchesInstructorItem = (item: AdminOrderItem) => {
      if (myCourseMap.has(item.courseId)) return true;
      return (
        normalizedName.length > 0 &&
        item.giangVien.trim().toLowerCase() === normalizedName
      );
    };

    allOrders.forEach((order) => {
      const createdMs = Date.parse(order.ngayTao);
      if (cutoffMs > 0 && (!Number.isFinite(createdMs) || createdMs < cutoffMs)) {
        return;
      }

      order.chiTiet.forEach((item) => {
        if (!matchesInstructorItem(item)) return;
        if (
          selectedCourseId !== "all" &&
          String(item.courseId) !== selectedCourseId
        ) {
          return;
        }

        const grossAmount = item.thanhTien;
        rows.push({
          orderId: order.id,
          orderCode: order.maDonHangCode,
          buyerName: order.tenKhachHang,
          buyerEmail: order.emailKhachHang,
          createdAt: order.ngayTao,
          status: order.trangThai,
          courseId: item.courseId,
          courseTitle: item.tenKhoaHoc,
          grossAmount,
          netAmount: Math.round(grossAmount * instructorShareRatio),
        });
      });
    });

    return rows.sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }, [
    allOrders,
    instructorShareRatio,
    myCourseMap,
    referenceNowMs,
    selectedCourseId,
    timeRange,
    user,
  ]);

  // Đánh giá thuộc khóa học của giảng viên
  const instructorReviews = useMemo<AdminReviewRecord[]>(() => {
    if (!user) return [];
    return allReviews.filter((review) => {
      if (review.trangThai !== "HienThi") return false;
      if (!myCourseMap.has(review.courseId)) return false;
      if (
        selectedCourseId !== "all" &&
        String(review.courseId) !== selectedCourseId
      ) {
        return false;
      }
      return true;
    });
  }, [allReviews, myCourseMap, selectedCourseId, user]);

  // Chỉ số KPI chính
  const metrics = useMemo(() => {
    const paidRows = instructorOrderRows.filter(
      (row) => row.status === "DaThanhToan",
    );
    const pendingRows = instructorOrderRows.filter(
      (row) => row.status === "ChoThanhToan",
    );

    const grossRevenue = paidRows.reduce((sum, row) => sum + row.grossAmount, 0);
    const netRevenue = paidRows.reduce((sum, row) => sum + row.netAmount, 0);
    const pendingRevenue = pendingRows.reduce(
      (sum, row) => sum + row.grossAmount,
      0,
    );

    const reviewCount = instructorReviews.length;
    const avgRating =
      reviewCount > 0
        ? instructorReviews.reduce((sum, rev) => sum + rev.soSao, 0) /
          reviewCount
        : 0;

    return {
      grossRevenue,
      netRevenue,
      pendingRevenue,
      paidEnrollments: paidRows.length,
      pendingEnrollments: pendingRows.length,
      reviewCount,
      avgRating,
    };
  }, [instructorOrderRows, instructorReviews]);

  // Dữ liệu biểu đồ theo ngày (7d / 30d) hoặc theo tháng (12m / all)
  const timeBuckets = useMemo<TimeBucket[]>(() => {
    const paidRows = instructorOrderRows.filter(
      (row) => row.status === "DaThanhToan",
    );
    if (paidRows.length === 0) return [];

    const groupByDay = timeRange === "7d" || timeRange === "30d";
    const bucketMap = new Map<string, TimeBucket>();

    const sortedAsc = [...paidRows].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );

    sortedAsc.forEach((row) => {
      const date = new Date(row.createdAt);
      if (Number.isNaN(date.getTime())) return;

      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");

      const key = groupByDay ? `${year}-${month}-${day}` : `${year}-${month}`;
      const label = groupByDay ? `${day}/${month}` : `${month}/${year}`;

      const current = bucketMap.get(key) ?? {
        key,
        label,
        revenue: 0,
        enrollments: 0,
      };
      current.revenue += row.grossAmount;
      current.enrollments += 1;
      bucketMap.set(key, current);
    });

    return Array.from(bucketMap.values());
  }, [instructorOrderRows, timeRange]);

  const maxBucketValue = useMemo(() => {
    if (timeBuckets.length === 0) return 1;
    return Math.max(
      1,
      ...timeBuckets.map((bucket) =>
        chartMetric === "revenue" ? bucket.revenue : bucket.enrollments,
      ),
    );
  }, [chartMetric, timeBuckets]);

  // Hiệu suất từng khóa học (luôn tính trên tất cả khóa học của giảng viên trong khung thời gian đang chọn)
  const coursePerformanceRows = useMemo(() => {
    const cutoffMs = getRangeCutoffMs(timeRange, referenceNowMs);

    return myCourses.map((course) => {
      const title = course.customTitle ?? t(course.titleKey);
      const categoryLabel =
        course.customCategory ??
        (categoryMessages[course.category]
          ? t(categoryMessages[course.category])
          : course.category);

      let paidCount = 0;
      let pendingCount = 0;
      let grossRevenue = 0;

      allOrders.forEach((order) => {
        const createdMs = Date.parse(order.ngayTao);
        if (cutoffMs > 0 && (!Number.isFinite(createdMs) || createdMs < cutoffMs)) {
          return;
        }
        order.chiTiet.forEach((item) => {
          if (item.courseId !== course.id) return;
          if (order.trangThai === "DaThanhToan") {
            paidCount += 1;
            grossRevenue += item.thanhTien;
          } else if (order.trangThai === "ChoThanhToan") {
            pendingCount += 1;
          }
        });
      });

      const courseReviews = allReviews.filter(
        (rev) => rev.trangThai === "HienThi" && rev.courseId === course.id,
      );
      const avgRating =
        courseReviews.length > 0
          ? courseReviews.reduce((sum, rev) => sum + rev.soSao, 0) /
            courseReviews.length
          : 0;

      return {
        id: course.id,
        title,
        category: categoryLabel,
        priceLabel: course.price,
        paidCount,
        pendingCount,
        reviewCount: courseReviews.length,
        avgRating,
        grossRevenue,
        netRevenue: Math.round(grossRevenue * instructorShareRatio),
      };
    });
  }, [
    allOrders,
    allReviews,
    instructorShareRatio,
    myCourses,
    referenceNowMs,
    t,
    timeRange,
  ]);

  // Phân bố sao đánh giá (5★ → 1★)
  const ratingDistribution = useMemo(() => {
    const total = instructorReviews.length;
    return [5, 4, 3, 2, 1].map((stars) => {
      const count = instructorReviews.filter((r) => r.soSao === stars).length;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { stars, count, percent };
    });
  }, [instructorReviews]);

  const handleOpenRevenueReport = () => {
    setShowReportDetails(true);
    window.setTimeout(() => {
      reportSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      [
        "Mã đơn",
        "Ngày tạo",
        "Học viên",
        "Email",
        "Khóa học",
        "Trạng thái",
        "Doanh thu (VND)",
        `Thực nhận (${100 - commissionRate}%) (VND)`,
      ],
      ...instructorOrderRows.map((row) => [
        row.orderCode,
        formatDateTimeVi(row.createdAt),
        row.buyerName,
        row.buyerEmail,
        row.courseTitle,
        ORDER_STATUS_META[row.status]?.label ?? row.status,
        String(row.grossAmount),
        String(row.netAmount),
      ]),
    ];

    downloadCsvFile(
      `bao-cao-doanh-thu-giang-vien-${new Date().toISOString().slice(0, 10)}.csv`,
      rows,
    );
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 2, mb: 6 }}>
      {/* Header & Bộ lọc */}
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        sx={{
          justifyContent: "space-between",
          alignItems: { md: "center" },
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: "bold", color: "#1c1d1f" }}>
            Hiệu suất giảng dạy
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73", mt: 0.5 }}>
            Theo dõi doanh thu, lượt ghi danh và phản hồi học viên trên các khóa học của bạn
          </Typography>
        </Box>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ alignItems: { sm: "center" } }}
        >
          <FormControl size="small" sx={{ minWidth: 230, bgcolor: "#fff" }}>
            <InputLabel id="perf-course-filter-label">Khóa học</InputLabel>
            <Select
              labelId="perf-course-filter-label"
              label="Khóa học"
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(String(e.target.value))}
            >
              <MenuItem value="all">
                Tất cả khóa học ({myCourses.length})
              </MenuItem>
              {myCourses.map((course) => (
                <MenuItem key={course.id} value={String(course.id)}>
                  {course.customTitle ?? t(course.titleKey)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 165, bgcolor: "#fff" }}>
            <InputLabel id="perf-range-filter-label">Khoảng thời gian</InputLabel>
            <Select
              labelId="perf-range-filter-label"
              label="Khoảng thời gian"
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as TimeRange)}
            >
              {(Object.keys(TIME_RANGE_LABELS) as TimeRange[]).map((key) => (
                <MenuItem key={key} value={key}>
                  {TIME_RANGE_LABELS[key]}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Stack>

      {/* 3 Thẻ thống kê KPI */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
          gap: 3,
          mb: 4,
        }}
      >
        <Paper
          elevation={0}
          sx={{ p: 3, border: "1px solid #d1d7dc", borderRadius: 2 }}
        >
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography
              variant="body2"
              sx={{ color: "#6a6f73", fontWeight: "bold" }}
            >
              Tổng doanh thu
            </Typography>
            <RevenueIcon sx={{ color: "#5624d0" }} />
          </Stack>
          <Typography
            variant="h4"
            sx={{ fontWeight: "bold", my: 1, color: "#1c1d1f" }}
          >
            {formatVnd(metrics.grossRevenue)}
          </Typography>
          <Typography variant="body2" sx={{ color: "#2d2f31" }}>
            Thực nhận ({100 - commissionRate}%):{" "}
            <strong>{formatVnd(metrics.netRevenue)}</strong>
          </Typography>
          {metrics.pendingRevenue > 0 && (
            <Typography variant="caption" sx={{ color: "#b4690e", display: "block", mt: 0.5 }}>
              Đang chờ Admin duyệt: {formatVnd(metrics.pendingRevenue)}
            </Typography>
          )}
        </Paper>

        <Paper
          elevation={0}
          sx={{ p: 3, border: "1px solid #d1d7dc", borderRadius: 2 }}
        >
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography
              variant="body2"
              sx={{ color: "#6a6f73", fontWeight: "bold" }}
            >
              Lượt ghi danh
            </Typography>
            <PeopleIcon sx={{ color: "#5624d0" }} />
          </Stack>
          <Typography
            variant="h4"
            sx={{ fontWeight: "bold", my: 1, color: "#1c1d1f" }}
          >
            {metrics.paidEnrollments.toLocaleString("vi-VN")}
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            {metrics.pendingEnrollments > 0
              ? `${metrics.pendingEnrollments} đơn đang chờ duyệt`
              : `Trên ${myCourses.length} khóa học của bạn`}
          </Typography>
        </Paper>

        <Paper
          elevation={0}
          sx={{ p: 3, border: "1px solid #d1d7dc", borderRadius: 2 }}
        >
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography
              variant="body2"
              sx={{ color: "#6a6f73", fontWeight: "bold" }}
            >
              Xếp hạng trung bình
            </Typography>
            <StarIcon sx={{ color: "#e59819" }} />
          </Stack>
          <Stack direction="row" spacing={1} sx={{ alignItems: "baseline", my: 1 }}>
            <Typography variant="h4" sx={{ fontWeight: "bold", color: "#1c1d1f" }}>
              {metrics.avgRating > 0
                ? metrics.avgRating.toFixed(2).replace(".", ",")
                : "0,00"}
            </Typography>
            <Typography variant="body2" sx={{ color: "#e59819", fontWeight: 700 }}>
              / 5 ★
            </Typography>
          </Stack>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            Từ {metrics.reviewCount} đánh giá học viên
          </Typography>
        </Paper>
      </Box>

      {/* Biểu đồ doanh thu / ghi danh theo thời gian */}
      <Paper
        elevation={0}
        sx={{
          p: 3,
          border: "1px solid #d1d7dc",
          borderRadius: 2,
          mb: 4,
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          sx={{
            justifyContent: "space-between",
            alignItems: { sm: "center" },
            mb: 2,
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <ChartIcon sx={{ color: "#5624d0" }} />
            <Typography variant="h6" sx={{ fontWeight: "bold" }}>
              {chartMetric === "revenue"
                ? "Doanh thu theo thời gian"
                : "Lượt ghi danh theo thời gian"}
            </Typography>
          </Stack>

          <Tabs
            value={chartMetric}
            onChange={(_e, val) => setChartMetric(val as ChartMetric)}
            sx={{ minHeight: 36 }}
          >
            <Tab
              value="revenue"
              label="Doanh thu"
              sx={{ minHeight: 36, textTransform: "none", fontWeight: 600 }}
            />
            <Tab
              value="enrollments"
              label="Ghi danh"
              sx={{ minHeight: 36, textTransform: "none", fontWeight: 600 }}
            />
          </Tabs>
        </Stack>

        <Divider sx={{ mb: 3 }} />

        {timeBuckets.length === 0 ? (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              py: 6,
              gap: 1,
            }}
          >
            <Typography variant="body1" sx={{ color: "#6a6f73" }}>
              Chưa có dữ liệu đơn hàng đã thanh toán trong khoảng thời gian này
            </Typography>
            <Typography variant="caption" sx={{ color: "#6a6f73" }}>
              Khi học viên mua khóa học của bạn và được duyệt thanh toán, biểu đồ sẽ tự cập nhật tại đây.
            </Typography>
          </Box>
        ) : (
          <Box sx={{ overflowX: "auto", pb: 1 }}>
            <Stack
              direction="row"
              spacing={2}
              sx={{
                alignItems: "flex-end",
                height: 220,
                pt: 3,
                px: 1,
                borderBottom: "1px solid #d1d7dc",
                minWidth: Math.max(420, timeBuckets.length * 64),
              }}
            >
              {timeBuckets.map((bucket) => {
                const value =
                  chartMetric === "revenue" ? bucket.revenue : bucket.enrollments;
                const heightPct = Math.max(
                  6,
                  Math.round((value / maxBucketValue) * 100),
                );
                const formattedValue =
                  chartMetric === "revenue"
                    ? formatVnd(bucket.revenue)
                    : `${bucket.enrollments} lượt`;

                return (
                  <Tooltip
                    key={bucket.key}
                    title={`${bucket.label}: ${formatVnd(bucket.revenue)} · ${bucket.enrollments} lượt ghi danh`}
                    arrow
                  >
                    <Stack
                      sx={{
                        flex: 1,
                        height: "100%",
                        justifyContent: "flex-end",
                        alignItems: "center",
                        gap: 0.75,
                        cursor: "pointer",
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          color: "#2d2f31",
                          fontWeight: 600,
                          fontSize: "0.7rem",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formattedValue}
                      </Typography>
                      <Box
                        sx={{
                          width: "100%",
                          maxWidth: 44,
                          height: `${heightPct}%`,
                          bgcolor: "#5624d0",
                          borderRadius: "4px 4px 0 0",
                          transition: "background-color 0.2s",
                          "&:hover": { bgcolor: "#401b9c" },
                        }}
                      />
                    </Stack>
                  </Tooltip>
                );
              })}
            </Stack>
            <Stack
              direction="row"
              spacing={2}
              sx={{
                px: 1,
                pt: 1,
                minWidth: Math.max(420, timeBuckets.length * 64),
              }}
            >
              {timeBuckets.map((bucket) => (
                <Typography
                  key={`${bucket.key}-label`}
                  variant="caption"
                  sx={{
                    flex: 1,
                    textAlign: "center",
                    color: "#6a6f73",
                    fontWeight: 500,
                  }}
                >
                  {bucket.label}
                </Typography>
              ))}
            </Stack>
          </Box>
        )}

        <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
          <Button
            variant="outlined"
            onClick={handleOpenRevenueReport}
            sx={{
              color: "#5624d0",
              borderColor: "#5624d0",
              textTransform: "none",
              fontWeight: "bold",
            }}
          >
            {showReportDetails
              ? "Đang xem báo cáo doanh thu ↓"
              : "Xem báo cáo doanh thu ›"}
          </Button>
        </Box>
      </Paper>

      {/* Bảng hiệu suất từng khóa học */}
      <Paper
        elevation={0}
        sx={{
          p: 3,
          border: "1px solid #d1d7dc",
          borderRadius: 2,
          mb: 4,
        }}
      >
        <Stack
          direction="row"
          sx={{
            justifyContent: "space-between",
            alignItems: "center",
            mb: 2,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: "bold" }}>
            Hiệu suất theo khóa học
          </Typography>
          {selectedCourseId !== "all" && (
            <Button
              size="small"
              onClick={() => setSelectedCourseId("all")}
              sx={{ textTransform: "none" }}
            >
              Hiện tất cả khóa học
            </Button>
          )}
        </Stack>

        {myCourses.length === 0 ? (
          <Stack spacing={1.5} sx={{ alignItems: "center", py: 4 }}>
            <Typography variant="body1" sx={{ color: "#6a6f73" }}>
              Bạn chưa có khóa học nào để thống kê hiệu suất.
            </Typography>
            <Button
              component={Link}
              href="/instructor/courses/create"
              variant="contained"
              startIcon={<AddIcon />}
              sx={{ textTransform: "none", fontWeight: "bold" }}
            >
              Tạo khóa học mới
            </Button>
          </Stack>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: "grey.100" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: "bold" }}>Khóa học</TableCell>
                  <TableCell sx={{ fontWeight: "bold" }}>Danh mục</TableCell>
                  <TableCell sx={{ fontWeight: "bold" }}>Giá bán</TableCell>
                  <TableCell align="right" sx={{ fontWeight: "bold" }}>
                    Ghi danh
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: "bold" }}>
                    Chờ duyệt
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: "bold" }}>
                    Đánh giá
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: "bold" }}>
                    Doanh thu
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: "bold" }}>
                    Thực nhận ({100 - commissionRate}%)
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {coursePerformanceRows.map((row) => {
                  const isSelected = selectedCourseId === String(row.id);
                  return (
                    <TableRow
                      key={row.id}
                      hover
                      selected={isSelected}
                      onClick={() =>
                        setSelectedCourseId(isSelected ? "all" : String(row.id))
                      }
                      sx={{ cursor: "pointer" }}
                    >
                      <TableCell sx={{ fontWeight: 600 }}>{row.title}</TableCell>
                      <TableCell>{row.category}</TableCell>
                      <TableCell>{row.priceLabel}</TableCell>
                      <TableCell align="right">{row.paidCount}</TableCell>
                      <TableCell align="right">{row.pendingCount}</TableCell>
                      <TableCell align="right">
                        {row.reviewCount > 0
                          ? `${row.avgRating.toFixed(1)} ★ (${row.reviewCount})`
                          : "—"}
                      </TableCell>
                      <TableCell align="right">
                        {formatVnd(row.grossRevenue)}
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{ fontWeight: 700, color: "#5624d0" }}
                      >
                        {formatVnd(row.netRevenue)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Báo cáo doanh thu chi tiết (khi bấm Xem báo cáo doanh thu) */}
      {showReportDetails && (
        <Paper
          ref={reportSectionRef}
          elevation={0}
          sx={{
            p: 3,
            border: "1px solid #d1d7dc",
            borderRadius: 2,
            mb: 4,
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{
              justifyContent: "space-between",
              alignItems: { sm: "center" },
              mb: 2,
            }}
          >
            <Box>
              <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                Báo cáo doanh thu & Giao dịch chi tiết
              </Typography>
              <Typography variant="caption" sx={{ color: "#6a6f73" }}>
                Tỷ lệ hoa hồng nền tảng hiện tại: {commissionRate}% · Giảng viên nhận{" "}
                {100 - commissionRate}%
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                size="small"
                startIcon={<DownloadIcon />}
                onClick={handleExportCsv}
                disabled={instructorOrderRows.length === 0}
                sx={{ textTransform: "none", fontWeight: 600 }}
              >
                Xuất CSV
              </Button>
              <Button
                size="small"
                onClick={() => setShowReportDetails(false)}
                sx={{ textTransform: "none" }}
              >
                Thu gọn
              </Button>
            </Stack>
          </Stack>

          {instructorOrderRows.length === 0 ? (
            <Typography variant="body2" sx={{ color: "#6a6f73", py: 3 }}>
              Chưa có giao dịch nào phát sinh cho bộ lọc hiện tại.
            </Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead sx={{ bgcolor: "grey.100" }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: "bold" }}>Mã đơn</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>Ngày</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>Học viên</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>Khóa học</TableCell>
                    <TableCell sx={{ fontWeight: "bold" }}>Trạng thái</TableCell>
                    <TableCell align="right" sx={{ fontWeight: "bold" }}>
                      Thanh toán
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: "bold" }}>
                      Thực nhận
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {instructorOrderRows.map((row, index) => {
                    const meta = ORDER_STATUS_META[row.status];
                    return (
                      <TableRow key={`${row.orderId}-${row.courseId}-${index}`} hover>
                        <TableCell sx={{ fontFamily: "monospace", fontSize: "0.8rem" }}>
                          {row.orderCode}
                        </TableCell>
                        <TableCell>{formatDateTimeVi(row.createdAt)}</TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {row.buyerName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {row.buyerEmail}
                          </Typography>
                        </TableCell>
                        <TableCell>{row.courseTitle}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={meta?.label ?? row.status}
                            color={meta?.color ?? "default"}
                          />
                        </TableCell>
                        <TableCell align="right">
                          {formatVnd(row.grossAmount)}
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>
                          {row.status === "DaThanhToan"
                            ? formatVnd(row.netAmount)
                            : "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}

      {/* Phân bố đánh giá & Phản hồi học viên */}
      <Paper
        elevation={0}
        sx={{
          p: 3,
          border: "1px solid #d1d7dc",
          borderRadius: 2,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: "bold", mb: 2 }}>
          Đánh giá từ học viên
        </Typography>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "280px 1fr" },
            gap: 4,
            alignItems: "start",
          }}
        >
          {/* Phân bố sao */}
          <Stack spacing={1.25}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "baseline", mb: 1 }}>
              <Typography variant="h3" sx={{ fontWeight: 800, color: "#b4690e" }}>
                {metrics.avgRating > 0 ? metrics.avgRating.toFixed(1) : "0.0"}
              </Typography>
              <Typography variant="body2" sx={{ color: "#6a6f73" }}>
                Xếp hạng khóa học ({metrics.reviewCount} đánh giá)
              </Typography>
            </Stack>
            {ratingDistribution.map((item) => (
              <Stack
                key={item.stars}
                direction="row"
                spacing={1.5}
                sx={{ alignItems: "center" }}
              >
                <Typography
                  variant="caption"
                  sx={{ minWidth: 36, fontWeight: 600 }}
                >
                  {item.stars} ★
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={item.percent}
                  sx={{
                    flex: 1,
                    height: 8,
                    borderRadius: 1,
                    bgcolor: "#eceff1",
                    "& .MuiLinearProgress-bar": { bgcolor: "#e59819" },
                  }}
                />
                <Typography
                  variant="caption"
                  sx={{ minWidth: 44, textAlign: "right", color: "#6a6f73" }}
                >
                  {item.percent}%
                </Typography>
              </Stack>
            ))}
          </Stack>

          {/* Danh sách bình luận */}
          <Stack spacing={2}>
            {instructorReviews.length === 0 ? (
              <Typography variant="body2" sx={{ color: "#6a6f73", py: 2 }}>
                Chưa có đánh giá nào từ học viên cho khóa học đang chọn.
              </Typography>
            ) : (
              instructorReviews.map((rev) => (
                <Paper
                  key={rev.id}
                  variant="outlined"
                  sx={{ p: 2, borderRadius: 1.5 }}
                >
                  <Stack
                    direction="row"
                    sx={{
                      justifyContent: "space-between",
                      alignItems: "center",
                      mb: 0.75,
                    }}
                  >
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {rev.tenHocVien}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#6a6f73" }}>
                        {rev.tenKhoaHoc} · {formatDateTimeVi(rev.ngayTao)}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      label={`${rev.soSao} / 5 ★`}
                      sx={{
                        bgcolor: "#fef5e7",
                        color: "#8a5a00",
                        fontWeight: 700,
                      }}
                    />
                  </Stack>
                  <Typography variant="body2" sx={{ color: "#2d2f31" }}>
                    {rev.binhLuan}
                  </Typography>
                </Paper>
              ))
            )}
          </Stack>
        </Box>
      </Paper>
    </Container>
  );
}
