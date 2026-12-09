"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  Rating,
  Snackbar,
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
  Search as SearchIcon,
  Visibility as ShowIcon,
  VisibilityOff as HideIcon,
} from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import {
  formatDateTimeVi,
  mergeReviewsWithStudentStore,
  REVIEW_STATUS_META,
} from "../../../lib/admin-helpers";
import {
  toggleReviewVisibility,
  type AdminReviewRecord,
  type AdminReviewStatus,
} from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useStudentStore } from "../../../lib/use-student-store";

export default function AdminReviewsPage() {
  const { store, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<AdminReviewStatus | "ALL">(
    "ALL",
  );
  const [starFilter, setStarFilter] = useState<string>("ALL");
  const [toast, setToast] = useState<string | null>(null);

  const allReviews = useMemo(() => {
    if (!store) return [];
    return mergeReviewsWithStudentStore(store.reviews, studentStore);
  }, [store, studentStore]);

  const filteredReviews = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    return allReviews.filter((rev) => {
      const matchesStatus =
        statusFilter === "ALL" || rev.trangThai === statusFilter;
      const matchesStar =
        starFilter === "ALL" || String(rev.soSao) === starFilter;
      const matchesQuery =
        !normalized ||
        rev.tenKhoaHoc.toLowerCase().includes(normalized) ||
        rev.tenHocVien.toLowerCase().includes(normalized) ||
        rev.binhLuan.toLowerCase().includes(normalized);
      return matchesStatus && matchesStar && matchesQuery;
    });
  }, [allReviews, searchTerm, statusFilter, starFilter]);

  const handleToggle = (review: AdminReviewRecord) => {
    const nextStatus: AdminReviewStatus =
      review.trangThai === "HienThi" ? "An" : "HienThi";
    toggleReviewVisibility(review.id, nextStatus, review);
    setToast(
      nextStatus === "An"
        ? `Đã ẩn đánh giá của ${review.tenHocVien}.`
        : `Đã hiển thị lại đánh giá của ${review.tenHocVien}.`,
    );
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store) return null;

  const visibleCount = allReviews.filter(
    (r) => r.trangThai === "HienThi",
  ).length;
  const hiddenCount = allReviews.filter((r) => r.trangThai === "An").length;

  return (
    <Box>
      <AdminPageHeader
        title="Quản lý đánh giá"
        subtitle="Kiểm soát bình luận, đánh giá sao từ học viên; ẩn nội dung spam hoặc hiển thị lại đánh giá hợp lệ."
        action={
          <Stack direction="row" spacing={1}>
            <Chip
              label={`Hiển thị: ${visibleCount}`}
              color="success"
              variant="outlined"
            />
            <Chip label={`Đã ẩn: ${hiddenCount}`} variant="outlined" />
          </Stack>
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
            placeholder="Tìm theo nội dung bình luận, khóa học hoặc học viên..."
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
              setStatusFilter(e.target.value as AdminReviewStatus | "ALL")
            }
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="ALL">Tất cả trạng thái</MenuItem>
            <MenuItem value="HienThi">Đang hiển thị</MenuItem>
            <MenuItem value="An">Đã ẩn</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Số sao"
            value={starFilter}
            onChange={(e) => setStarFilter(e.target.value)}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="ALL">Tất cả sao</MenuItem>
            <MenuItem value="5">5 sao</MenuItem>
            <MenuItem value="4">4 sao</MenuItem>
            <MenuItem value="3">3 sao</MenuItem>
            <MenuItem value="2">2 sao</MenuItem>
            <MenuItem value="1">1 sao</MenuItem>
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
              <TableCell sx={{ fontWeight: 700 }}>Học viên</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Xếp hạng & Bình luận</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Ngày tạo</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                Thao tác
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredReviews.length > 0 ? (
              filteredReviews.map((review) => {
                const statusMeta = REVIEW_STATUS_META[review.trangThai];
                const isHidden = review.trangThai === "An";
                return (
                  <TableRow
                    key={review.id}
                    hover
                    sx={{ opacity: isHidden ? 0.72 : 1 }}
                  >
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {review.tenHocVien}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {review.emailHocVien}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 260 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {review.tenKhoaHoc}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 380 }}>
                      <Rating value={review.soSao} readOnly size="small" />
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {review.binhLuan}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ fontSize: 13, color: "#6a6f73" }}>
                      {formatDateTimeVi(review.ngayTao)}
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
                        variant={isHidden ? "contained" : "outlined"}
                        color={isHidden ? "success" : "inherit"}
                        startIcon={
                          isHidden ? (
                            <ShowIcon fontSize="small" />
                          ) : (
                            <HideIcon fontSize="small" />
                          )
                        }
                        onClick={() => handleToggle(review)}
                        sx={{ textTransform: "none", fontWeight: 600 }}
                      >
                        {isHidden ? "Hiển thị lại" : "Ẩn đánh giá"}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    Không có đánh giá nào phù hợp bộ lọc.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3200}
        onClose={() => setToast(null)}
        message={toast}
      />
    </Box>
  );
}
