"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Chip,
  Container,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import {
  COURSE_STATUS_META,
  computeUnifiedPlatformMetrics,
} from "../../../lib/admin-helpers";
import { formatVnd } from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { useStudentStore } from "../../../lib/use-student-store";

export default function PerformancePage() {
  const auth = useAuthSession();
  const { store: adminStore, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();
  const [selectedCourseId, setSelectedCourseId] = useState<string>("ALL");

  const data = useMemo(() => {
    if (!adminStore) return null;
    const metrics = computeUnifiedPlatformMetrics(adminStore, studentStore);
    const userEmail = auth.user?.email?.toLowerCase();
    const userName = auth.user?.name?.toLowerCase();

    const ownCourses = metrics.courseMetrics.filter(
      ({ course }) =>
        (userEmail && course.emailGiangVien.toLowerCase() === userEmail) ||
        (userName && course.giangVien.toLowerCase() === userName),
    );
    const scopedCourses =
      ownCourses.length > 0 ? ownCourses : metrics.courseMetrics;

    const visibleCourses =
      selectedCourseId === "ALL"
        ? scopedCourses
        : scopedCourses.filter(
            (item) => String(item.course.id) === selectedCourseId,
          );

    const grossRevenue = visibleCourses.reduce(
      (sum, item) => sum + item.paidRevenue,
      0,
    );
    const instructorRevenue = visibleCourses.reduce(
      (sum, item) => sum + item.instructorShare,
      0,
    );
    const totalEnrollments = visibleCourses.reduce(
      (sum, item) => sum + item.paidEnrollments,
      0,
    );
    const totalReviewCount = visibleCourses.reduce(
      (sum, item) => sum + item.reviewCount,
      0,
    );
    const weightedRatingSum = visibleCourses.reduce(
      (sum, item) => sum + item.averageRating * item.reviewCount,
      0,
    );
    const avgRating =
      totalReviewCount > 0
        ? (weightedRatingSum / totalReviewCount).toFixed(2)
        : "0.00";

    return {
      commissionRate: metrics.finance.commissionRate,
      scopedCourses,
      visibleCourses,
      grossRevenue,
      instructorRevenue,
      totalEnrollments,
      avgRating,
      totalReviewCount,
    };
  }, [adminStore, studentStore, auth.user, selectedCourseId]);

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Alert severity="error">{error}</Alert>
      </Container>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 2, mb: 4 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", sm: "center" },
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: "bold", color: "#1c1d1f" }}>
            Hiệu suất giảng dạy
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Thống kê trực tiếp từ các đơn hàng đã thanh toán ({100 - data.commissionRate}% giảng viên / {data.commissionRate}% nền tảng).
          </Typography>
        </Box>
        <TextField
          select
          size="small"
          label="Lọc khóa học"
          value={selectedCourseId}
          onChange={(e) => setSelectedCourseId(e.target.value)}
          sx={{ minWidth: 260, bgcolor: "#fff" }}
        >
          <MenuItem value="ALL">
            Tất cả khóa học ({data.scopedCourses.length})
          </MenuItem>
          {data.scopedCourses.map((item) => (
            <MenuItem key={item.course.id} value={String(item.course.id)}>
              {item.course.tenKhoaHoc}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
          gap: 3,
          mb: 4,
        }}
      >
        <Paper elevation={0} sx={{ p: 3, border: "1px solid #d1d7dc", borderRadius: 2 }}>
          <Typography variant="body2" sx={{ color: "#6a6f73", fontWeight: "bold" }}>
            Thu nhập thực nhận ({100 - data.commissionRate}%)
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: "bold", my: 1, color: "#0f766e" }}>
            {formatVnd(data.instructorRevenue)}
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            Tổng doanh thu gộp: {formatVnd(data.grossRevenue)}
          </Typography>
        </Paper>

        <Paper elevation={0} sx={{ p: 3, border: "1px solid #d1d7dc", borderRadius: 2 }}>
          <Typography variant="body2" sx={{ color: "#6a6f73", fontWeight: "bold" }}>
            Lượt ghi danh đã duyệt
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: "bold", my: 1, color: "#1c1d1f" }}>
            {data.totalEnrollments}
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            Từ các đơn hàng được Admin xác nhận
          </Typography>
        </Paper>

        <Paper elevation={0} sx={{ p: 3, border: "1px solid #d1d7dc", borderRadius: 2 }}>
          <Typography variant="body2" sx={{ color: "#6a6f73", fontWeight: "bold" }}>
            Xếp hạng trung bình
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: "bold", my: 1, color: "#1c1d1f" }}>
            {data.avgRating} ★
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            Từ {data.totalReviewCount} đánh giá đang hiển thị
          </Typography>
        </Paper>
      </Box>

      <Paper elevation={0} sx={{ border: "1px solid #d1d7dc", borderRadius: 2, overflow: "hidden" }}>
        <Box sx={{ px: 3, py: 2, borderBottom: "1px solid #d1d7dc", bgcolor: "#fff" }}>
          <Typography variant="h6" sx={{ fontWeight: "bold" }}>
            Chi tiết hiệu suất theo từng khóa học
          </Typography>
        </Box>
        <TableContainer sx={{ bgcolor: "#fff" }}>
          <Table size="small">
            <TableHead sx={{ bgcolor: "#f8f9fb" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Ghi danh</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Doanh thu</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Thực nhận GV</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Đánh giá</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.visibleCourses.map((item) => {
                const statusMeta = COURSE_STATUS_META[item.course.trangThai];
                return (
                  <TableRow key={item.course.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {item.course.tenKhoaHoc}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {item.course.giangVien} · {item.course.danhMuc}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={statusMeta.label} color={statusMeta.color} size="small" />
                    </TableCell>
                    <TableCell align="right">{item.paidEnrollments}</TableCell>
                    <TableCell align="right">{formatVnd(item.paidRevenue)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: "#0f766e" }}>
                      {formatVnd(item.instructorShare)}
                    </TableCell>
                    <TableCell align="right">
                      {item.reviewCount > 0
                        ? `${item.averageRating} ★ (${item.reviewCount})`
                        : "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Container>
  );
}
