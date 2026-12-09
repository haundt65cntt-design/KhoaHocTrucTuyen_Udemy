"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Block as DisableIcon,
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
} from "@mui/icons-material";
import { AdminPageHeader } from "../../../components/admin-page-header";
import {
  COURSE_LEVEL_LABELS,
  COURSE_STATUS_META,
  formatDateVi,
} from "../../../lib/admin-helpers";
import {
  formatVnd,
  updateCourseApproval,
  type AdminCourseRecord,
  type AdminCourseStatus,
} from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";

const QUICK_REJECT_REASONS = [
  "Thiếu video xem thử miễn phí ở chương đầu tiên.",
  "Âm thanh hoặc hình ảnh bài giảng chưa đạt chuẩn HD.",
  "Mô tả khóa học và mục tiêu đầu ra còn sơ sài.",
];

export default function AdminCoursesPage() {
  const { store, error } = useAdminStore();
  const [tab, setTab] = useState<AdminCourseStatus | "ALL">("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [detailCourse, setDetailCourse] = useState<AdminCourseRecord | null>(
    null,
  );
  const [rejectTarget, setRejectTarget] = useState<AdminCourseRecord | null>(
    null,
  );
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const filteredCourses = useMemo(() => {
    if (!store) return [];
    const normalized = searchTerm.trim().toLowerCase();
    return store.courses.filter((course) => {
      const matchesTab = tab === "ALL" || course.trangThai === tab;
      const matchesCategory =
        categoryFilter === "ALL" || course.danhMuc === categoryFilter;
      const matchesQuery =
        !normalized ||
        course.tenKhoaHoc.toLowerCase().includes(normalized) ||
        course.giangVien.toLowerCase().includes(normalized);
      return matchesTab && matchesCategory && matchesQuery;
    });
  }, [store, tab, categoryFilter, searchTerm]);

  const handleApprove = (course: AdminCourseRecord) => {
    updateCourseApproval({ courseId: course.id, trangThai: "DaDuyet" });
    setToast(`Đã phê duyệt khóa học "${course.tenKhoaHoc}".`);
    if (detailCourse?.id === course.id) {
      setDetailCourse(null);
    }
  };

  const handleToggleDisable = (course: AdminCourseRecord) => {
    const nextStatus =
      course.trangThai === "NgungBan" ? "DaDuyet" : "NgungBan";
    updateCourseApproval({ courseId: course.id, trangThai: nextStatus });
    setToast(
      nextStatus === "NgungBan"
        ? `Đã chuyển "${course.tenKhoaHoc}" sang ngừng bán.`
        : `Đã mở bán lại "${course.tenKhoaHoc}".`,
    );
  };

  const handleRejectSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError("Vui lòng nhập lý do từ chối để giảng viên chỉnh sửa.");
      return;
    }
    updateCourseApproval({
      courseId: rejectTarget.id,
      trangThai: "TuChoi",
      lyDoTuChoi: rejectReason,
    });
    setToast(`Đã từ chối khóa học "${rejectTarget.tenKhoaHoc}".`);
    setRejectTarget(null);
    setRejectReason("");
    setRejectError(null);
    if (detailCourse?.id === rejectTarget.id) {
      setDetailCourse(null);
    }
  };

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!store) return null;

  const pendingCount = store.courses.filter(
    (c) => c.trangThai === "ChoDuyet",
  ).length;
  const approvedCount = store.courses.filter(
    (c) => c.trangThai === "DaDuyet",
  ).length;
  const rejectedCount = store.courses.filter(
    (c) => c.trangThai === "TuChoi",
  ).length;

  return (
    <Box>
      <AdminPageHeader
        title="Duyệt khóa học"
        subtitle="Kiểm duyệt nội dung khóa học do giảng viên gửi lên: phê duyệt xuất bản hoặc từ chối kèm phản hồi chi tiết."
      />

      <Paper
        elevation={0}
        sx={{
          mb: 3,
          border: "1px solid #e4e7ec",
          borderRadius: 2.5,
          bgcolor: "#fff",
          overflow: "hidden",
        }}
      >
        <Tabs
          value={tab}
          onChange={(_e, next) => setTab(next as AdminCourseStatus | "ALL")}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 2, borderBottom: "1px solid #e4e7ec" }}
        >
          <Tab label={`Tất cả (${store.courses.length})`} value="ALL" />
          <Tab label={`Chờ duyệt (${pendingCount})`} value="ChoDuyet" />
          <Tab label={`Đã duyệt (${approvedCount})`} value="DaDuyet" />
          <Tab label={`Từ chối (${rejectedCount})`} value="TuChoi" />
          <Tab label="Ngừng bán" value="NgungBan" />
        </Tabs>

        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          sx={{ p: 2 }}
        >
          <TextField
            fullWidth
            size="small"
            placeholder="Tìm theo tên khóa học hoặc giảng viên..."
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
            label="Danh mục"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            sx={{ minWidth: 210 }}
          >
            <MenuItem value="ALL">Tất cả danh mục</MenuItem>
            {store.categories.map((cat) => (
              <MenuItem key={cat.id} value={cat.tenDanhMuc}>
                {cat.tenDanhMuc}
              </MenuItem>
            ))}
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
              <TableCell sx={{ fontWeight: 700 }}>Khóa học</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Giảng viên</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Danh mục</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Giá bán</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Trạng thái</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                Kiểm duyệt
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredCourses.length > 0 ? (
              filteredCourses.map((course) => {
                const statusMeta = COURSE_STATUS_META[course.trangThai];
                return (
                  <TableRow key={course.id} hover>
                    <TableCell sx={{ maxWidth: 360 }}>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Box
                          component="img"
                          src={course.anhBia}
                          alt=""
                          sx={{
                            width: 68,
                            height: 42,
                            objectFit: "cover",
                            borderRadius: 1,
                            flexShrink: 0,
                            bgcolor: "#eceff3",
                          }}
                        />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 700 }}
                            noWrap
                          >
                            {course.tenKhoaHoc}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {course.soBaiHoc} bài học •{" "}
                            {COURSE_LEVEL_LABELS[course.trinhDo]}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {course.giangVien}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {course.emailGiangVien}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={course.danhMuc} size="small" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {formatVnd(course.giaKhuyenMai ?? course.giaGoc)}
                      </Typography>
                      {course.giaKhuyenMai !== null && (
                        <Typography
                          variant="caption"
                          sx={{
                            textDecoration: "line-through",
                            color: "#6a6f73",
                          }}
                        >
                          {formatVnd(course.giaGoc)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={statusMeta.label}
                        color={statusMeta.color}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack
                        direction="row"
                        spacing={0.5}
                        sx={{ justifyContent: "flex-end" }}
                      >
                        <Tooltip title="Xem chi tiết">
                          <IconButton
                            size="small"
                            aria-label={`Xem ${course.tenKhoaHoc}`}
                            onClick={() => setDetailCourse(course)}
                          >
                            <ViewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {course.trangThai !== "DaDuyet" && (
                          <Tooltip title="Phê duyệt khóa học">
                            <IconButton
                              size="small"
                              color="success"
                              aria-label={`Phê duyệt ${course.tenKhoaHoc}`}
                              onClick={() => handleApprove(course)}
                            >
                              <ApproveIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {course.trangThai !== "TuChoi" && (
                          <Tooltip title="Từ chối khóa học">
                            <IconButton
                              size="small"
                              color="error"
                              aria-label={`Từ chối ${course.tenKhoaHoc}`}
                              onClick={() => {
                                setRejectTarget(course);
                                setRejectReason(course.lyDoTuChoi ?? "");
                                setRejectError(null);
                              }}
                            >
                              <RejectIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {(course.trangThai === "DaDuyet" ||
                          course.trangThai === "NgungBan") && (
                          <Tooltip
                            title={
                              course.trangThai === "NgungBan"
                                ? "Mở bán lại"
                                : "Ngừng bán"
                            }
                          >
                            <IconButton
                              size="small"
                              aria-label={`Chuyển trạng thái ${course.tenKhoaHoc}`}
                              onClick={() => handleToggleDisable(course)}
                            >
                              <DisableIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    Không có khóa học nào trong trạng thái này.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={Boolean(detailCourse)}
        onClose={() => setDetailCourse(null)}
        maxWidth="md"
        fullWidth
      >
        {detailCourse && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>
              Kiểm duyệt khóa học #{detailCourse.id}
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2.5}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                  <Box
                    component="img"
                    src={detailCourse.anhBia}
                    alt={detailCourse.tenKhoaHoc}
                    sx={{
                      width: { xs: "100%", sm: 220 },
                      height: 132,
                      objectFit: "cover",
                      borderRadius: 1.5,
                    }}
                  />
                  <Box sx={{ flex: 1 }}>
                    <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                      <Chip label={detailCourse.danhMuc} size="small" />
                      <Chip
                        label={COURSE_STATUS_META[detailCourse.trangThai].label}
                        color={COURSE_STATUS_META[detailCourse.trangThai].color}
                        size="small"
                      />
                    </Stack>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      {detailCourse.tenKhoaHoc}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 0.5 }}
                    >
                      Giảng viên: <strong>{detailCourse.giangVien}</strong> (
                      {detailCourse.emailGiangVien})
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      Giá niêm yết:{" "}
                      <strong>
                        {formatVnd(
                          detailCourse.giaKhuyenMai ?? detailCourse.giaGoc,
                        )}
                      </strong>{" "}
                      • {detailCourse.soBaiHoc} bài học • Tạo ngày{" "}
                      {formatDateVi(detailCourse.ngayTao)}
                    </Typography>
                  </Box>
                </Stack>
                <Divider />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Mô tả ngắn
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5, color: "#475467" }}>
                    {detailCourse.moTaNgan}
                  </Typography>
                </Box>
                {detailCourse.lyDoTuChoi && (
                  <Alert severity="error">
                    <strong>Lý do từ chối hiện tại:</strong>{" "}
                    {detailCourse.lyDoTuChoi}
                  </Alert>
                )}
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
              <Button onClick={() => setDetailCourse(null)}>Đóng</Button>
              <Button
                variant="outlined"
                color="error"
                onClick={() => {
                  setRejectTarget(detailCourse);
                  setRejectReason(detailCourse.lyDoTuChoi ?? "");
                  setRejectError(null);
                }}
              >
                Từ chối
              </Button>
              <Button
                variant="contained"
                color="success"
                onClick={() => handleApprove(detailCourse)}
              >
                Phê duyệt khóa học
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        maxWidth="sm"
        fullWidth
      >
        <Box component="form" onSubmit={handleRejectSubmit}>
          <DialogTitle sx={{ fontWeight: 700 }}>
            Từ chối phê duyệt khóa học
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              <Typography variant="body2">
                Khóa học: <strong>{rejectTarget?.tenKhoaHoc}</strong>
              </Typography>
              {rejectError && <Alert severity="error">{rejectError}</Alert>}
              <Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mb: 1 }}
                >
                  Chọn nhanh lý do phổ biến:
                </Typography>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: "wrap" }}
                >
                  {QUICK_REJECT_REASONS.map((reason) => (
                    <Chip
                      key={reason}
                      label={reason}
                      size="small"
                      clickable
                      onClick={() => setRejectReason(reason)}
                    />
                  ))}
                </Stack>
              </Box>
              <TextField
                required
                fullWidth
                multiline
                minRows={3}
                label="Lý do từ chối gửi giảng viên"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setRejectTarget(null)}>Hủy</Button>
            <Button type="submit" variant="contained" color="error">
              Xác nhận từ chối
            </Button>
          </DialogActions>
        </Box>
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
