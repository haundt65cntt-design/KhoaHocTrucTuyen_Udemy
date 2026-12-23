"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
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
  DeleteOutlined as DeleteIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import { formatDateTimeVi } from "../../../lib/admin-helpers";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import {
  getPublicCourses,
  type BackendCourseListItem,
} from "../../../services/courses-api";
import {
  adminDeleteReviewApi,
  getCourseReviewsApi,
  type BackendCourseReview,
} from "../../../services/reviews-api";

type AdminReviewRow = BackendCourseReview & {
  tenKhoaHoc: string;
};

export default function AdminReviewsPage() {
  const [courses, setCourses] = useState<BackendCourseListItem[]>([]);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("ALL");
  const [starFilter, setStarFilter] = useState<string>("ALL");

  const [deleteTarget, setDeleteTarget] = useState<AdminReviewRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchReviewsPayload = useCallback(async () => {
    const courseRes = await getPublicCourses(1, 50);
    const courseList = courseRes.items;
    const perCourse = await Promise.all(
      courseList.map(async (course) => {
        try {
          const list = await getCourseReviewsApi(course.id);
          return list.map((rev) => ({
            ...rev,
            tenKhoaHoc: course.title,
          }));
        } catch {
          return [] as AdminReviewRow[];
        }
      }),
    );

    const merged = perCourse
      .flat()
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    return { courseList, merged };
  }, []);

  const loadAllReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { courseList, merged } = await fetchReviewsPayload();
      setCourses(courseList);
      setReviews(merged);
    } catch (err) {
      setError(
        getFriendlyApiErrorMessage(err, "Không thể tải danh sách đánh giá."),
      );
    } finally {
      setLoading(false);
    }
  }, [fetchReviewsPayload]);

  useEffect(() => {
    let active = true;
    fetchReviewsPayload()
      .then(({ courseList, merged }) => {
        if (!active) return;
        setCourses(courseList);
        setReviews(merged);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          getFriendlyApiErrorMessage(err, "Không thể tải danh sách đánh giá."),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchReviewsPayload]);

  const filteredReviews = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    return reviews.filter((rev) => {
      const matchesCourse =
        courseFilter === "ALL" || String(rev.maKhoaHoc) === courseFilter;
      const matchesStar =
        starFilter === "ALL" || String(rev.soSao) === starFilter;
      const authorName = (rev.nguoiDung?.hoTen ?? "").toLowerCase();
      const comment = (rev.binhLuan ?? "").toLowerCase();
      const courseName = rev.tenKhoaHoc.toLowerCase();
      const matchesQuery =
        !normalized ||
        courseName.includes(normalized) ||
        authorName.includes(normalized) ||
        comment.includes(normalized);
      return matchesCourse && matchesStar && matchesQuery;
    });
  }, [reviews, searchTerm, courseFilter, starFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await adminDeleteReviewApi(deleteTarget.maDanhGia);
      setReviews((prev) =>
        prev.filter((item) => item.maDanhGia !== deleteTarget.maDanhGia),
      );
      setToast(
        `Đã xóa đánh giá #${deleteTarget.maDanhGia} của ${deleteTarget.nguoiDung?.hoTen || "học viên"}.`,
      );
      setDeleteTarget(null);
    } catch (err) {
      setError(
        getFriendlyApiErrorMessage(err, "Không thể xóa đánh giá vi phạm."),
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box>
      <AdminPageHeader
        title="Quản lý đánh giá"
        subtitle="Theo dõi đánh giá học viên từ Backend API và xóa các đánh giá vi phạm."
        action={
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Chip
              label={`Đang hiển thị: ${reviews.length}`}
              color="success"
              variant="outlined"
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => void loadAllReviews()}
              disabled={loading}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              Làm mới
            </Button>
          </Stack>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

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
            placeholder="Tìm theo nội dung bình luận, khóa học hoặc tên học viên..."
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
            label="Khóa học"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="ALL">Tất cả khóa học</MenuItem>
            {courses.map((course) => (
              <MenuItem key={course.id} value={String(course.id)}>
                {course.title}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Số sao"
            value={starFilter}
            onChange={(e) => setStarFilter(e.target.value)}
            sx={{ minWidth: 140 }}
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
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                Thao tác
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 5 }}>
                  <CircularProgress size={28} />
                </TableCell>
              </TableRow>
            ) : filteredReviews.length > 0 ? (
              filteredReviews.map((review) => {
                const authorName = review.nguoiDung?.hoTen || "Học viên";
                return (
                  <TableRow key={review.maDanhGia} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                        <Avatar
                          src={review.nguoiDung?.anhDaiDien || undefined}
                          alt={authorName}
                          sx={{ width: 32, height: 32, fontSize: 13 }}
                        >
                          {authorName[0]?.toUpperCase() || "H"}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {authorName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            ID người dùng: #{review.maNguoiDung}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 260 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {review.tenKhoaHoc}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Mã khóa học: #{review.maKhoaHoc}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 380 }}>
                      <Rating value={review.soSao} readOnly size="small" />
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {review.binhLuan || "(Không có nhận xét)"}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ fontSize: 13, color: "#6a6f73" }}>
                      {formatDateTimeVi(review.createdAt)}
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        startIcon={<DeleteIcon fontSize="small" />}
                        onClick={() => setDeleteTarget(review)}
                        sx={{ textTransform: "none", fontWeight: 600 }}
                      >
                        Xóa vi phạm
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    Không có đánh giá nào phù hợp bộ lọc.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Xác nhận xóa đánh giá vi phạm</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Bạn có chắc muốn xóa vĩnh viễn đánh giá #{deleteTarget?.maDanhGia}{" "}
            của{" "}
            <strong>
              {deleteTarget?.nguoiDung?.hoTen || "học viên"}
            </strong>{" "}
            cho khóa học <strong>{deleteTarget?.tenKhoaHoc}</strong>?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            sx={{ textTransform: "none" }}
          >
            Hủy
          </Button>
          <Button
            onClick={() => void handleConfirmDelete()}
            color="error"
            variant="contained"
            disabled={deleting}
            sx={{ textTransform: "none" }}
          >
            {deleting ? "Đang xóa..." : "Xóa đánh giá"}
          </Button>
        </DialogActions>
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
