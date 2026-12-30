"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  IconButton,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  PlayCircleOutlined as PlayPreviewIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Send as SendIcon,
  Visibility as VisibilityIcon,
} from "@mui/icons-material";
import Link from "next/link";
import { useAuthSession } from "../../../lib/use-auth-session";
import {
  archiveAndDeleteCourse,
  fetchServerCatalogMeta,
  getLocalDeletedCourseIds,
  INSTRUCTOR_COURSES_EVENT,
  type StoredInstructorCourse,
} from "../../../lib/use-catalog-courses";
import { getFriendlyApiErrorMessage } from "../../../services/api";
import {
  getCategories,
  type BackendCategory,
} from "../../../services/categories-api";
import {
  getMyCourses,
  submitCourseApi,
  type BackendCourseDetail,
} from "../../../services/courses-api";

interface CourseRow {
  id: string;
  source: "backend" | "local";
  ownerId?: number;
  title: string;
  category: string;
  price: number;
  status: string;
  rejectionReason?: string | null;
  studentsCount: number;
}

function mapStatusChip(status: string, rejectionReason?: string | null) {
  switch (status) {
    case "DaDuyet":
    case "published":
      return <Chip label="Đã xuất bản" color="success" size="small" />;
    case "ChoDuyet":
    case "pending":
      return <Chip label="Chờ duyệt" color="warning" size="small" />;
    case "TuChoi":
      return (
        <Tooltip title={rejectionReason || "Khóa học cần chỉnh sửa thêm"}>
          <Chip label="Từ chối" color="error" size="small" />
        </Tooltip>
      );
    case "BanNhap":
    case "draft":
    default:
      return <Chip label="Bản nháp" color="default" size="small" />;
  }
}

export default function InstructorCoursesPage() {
  const auth = useAuthSession();
  const ownerId = auth.user?.id;

  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  const loadCourses = useCallback(async () => {
    setIsLoading(true);
    setApiError("");

    let categories: BackendCategory[] = [];
    let backendCourses: BackendCourseDetail[] = [];
    let serverDeletedIds: string[] = [];
    let loadErr = "";

    try {
      const [catList, myList, serverMeta] = await Promise.all([
        getCategories().catch(() => []),
        getMyCourses(),
        fetchServerCatalogMeta().catch(() => ({
          thumbnails: {},
          deletedIds: [],
          deletedCourses: {},
        })),
      ]);
      categories = catList;
      backendCourses = myList;
      serverDeletedIds = serverMeta.deletedIds;
    } catch (err) {
      const serverMeta = await fetchServerCatalogMeta().catch(() => ({
        thumbnails: {},
        deletedIds: [],
        deletedCourses: {},
      }));
      serverDeletedIds = serverMeta.deletedIds;
      const message = getFriendlyApiErrorMessage(
        err,
        "Không thể tải danh sách khóa học từ máy chủ.",
      );
      loadErr =
        message === "Failed to fetch"
          ? "Không kết nối được máy chủ API (http://localhost:3001). Đang hiển thị các khóa học lưu cục bộ."
          : message;
    }

    const deletedSet = new Set<string>([
      ...serverDeletedIds,
      ...getLocalDeletedCourseIds(),
    ]);

    const catMap = new Map(
      categories.map((cat) => [cat.maDanhMuc, cat.tenDanhMuc]),
    );

    const backendRows: CourseRow[] = backendCourses.map((item) => {
      const rawPrice =
        item.giaKhuyenMai !== null && item.giaKhuyenMai !== undefined
          ? Number(item.giaKhuyenMai)
          : Number(item.giaGoc);
      return {
        id: String(item.maKhoaHoc),
        source: "backend",
        ownerId: item.maGiangVien,
        title: item.tenKhoaHoc,
        category:
          item.danhMuc?.tenDanhMuc ??
          catMap.get(item.maDanhMuc) ??
          `Danh mục #${item.maDanhMuc}`,
        price: Number.isFinite(rawPrice) ? rawPrice : 0,
        status: item.trangThai || "BanNhap",
        rejectionReason: item.lyDoTuChoi,
        studentsCount: 0,
      };
    });

    const backendIds = new Set(backendRows.map((row) => row.id));
    let localRows: CourseRow[] = [];
    try {
      const raw = localStorage.getItem("instructor_created_courses");
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed) && ownerId !== undefined) {
        localRows = parsed
          .filter(
            (item): item is StoredInstructorCourse =>
              Boolean(item) &&
              typeof item === "object" &&
              "id" in item &&
              "ownerId" in item &&
              item.ownerId === ownerId &&
              !backendIds.has(String(item.id)),
          )
          .map((item) => ({
            id: String(item.id),
            source: "local" as const,
            ownerId: item.ownerId,
            title: item.title ?? "Khóa học chưa có tiêu đề",
            category: item.category ?? "Lập trình",
            price: Number(item.price) || 0,
            status: item.status ?? "draft",
            studentsCount: Number(item.studentsCount) || 0,
          }));
      }
    } catch {
      localRows = [];
    }

    setCourses(
      [...backendRows, ...localRows].filter(
        (row) => !deletedSet.has(String(row.id)),
      ),
    );
    setApiError(loadErr);
    setIsLoading(false);
  }, [ownerId]);

  useEffect(() => {
    if (auth.status !== "signed-in" || ownerId === undefined) {
      return;
    }
    const timer = window.setTimeout(() => {
      void loadCourses();
    }, 0);
    const onLocalChange = () => {
      void loadCourses();
    };
    window.addEventListener(INSTRUCTOR_COURSES_EVENT, onLocalChange);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(INSTRUCTOR_COURSES_EVENT, onLocalChange);
    };
  }, [auth.status, loadCourses, ownerId]);

  const filteredCourses = courses.filter((course) =>
    course.title.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleSubmitCourse = async (course: CourseRow) => {
    setApiError("");
    setSubmittingId(course.id);
    try {
      const updated = await submitCourseApi(course.id);
      setCourses((prev) =>
        prev.map((item) =>
          item.id === course.id
            ? { ...item, status: updated.trangThai || "ChoDuyet" }
            : item,
        ),
      );
      setToast(`Đã gửi duyệt khóa học "${course.title}".`);
    } catch (err) {
      setApiError(
        getFriendlyApiErrorMessage(err, "Không thể gửi duyệt khóa học."),
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDelete = async (course: CourseRow) => {
    if (
      !confirm(
        `Bạn có chắc chắn muốn xóa khóa học "${course.title}" không?\n\nKhóa học sẽ không còn hiển thị trên trang chủ và với người chưa mua, nhưng học viên đã mua vẫn có thể tiếp tục học.`,
      )
    ) {
      return;
    }

    setApiError("");
    setDeletingId(course.id);

    try {
      const { softDeletedOnly } = await archiveAndDeleteCourse({
        courseId: course.id,
        source: course.source,
        fallbackMeta: {
          ownerId: course.ownerId ?? auth.user?.id,
          ownerEmail: auth.user?.email,
          title: course.title,
          category: course.category,
          instructor: auth.user?.name,
          priceAmount: course.price,
        },
      });
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      setToast(
        softDeletedOnly
          ? `Đã xóa khóa học "${course.title}" khỏi trang chủ (học viên đã mua vẫn có thể tiếp tục học).`
          : `Đã xóa khóa học "${course.title}".`,
      );
    } catch (err) {
      setApiError(
        getFriendlyApiErrorMessage(err, "Không thể xóa khóa học."),
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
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
          <Typography variant="h4" sx={{ fontWeight: "bold" }}>
            Quản lý Khóa học
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            disabled={isLoading}
            onClick={() => void loadCourses()}
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            Làm mới
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            component={Link}
            href="/instructor/courses/create"
            sx={{ textTransform: "none", fontWeight: "bold" }}
          >
            Tạo khóa học mới
          </Button>
        </Stack>
      </Stack>

      {apiError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {apiError}
        </Alert>
      )}

      <Paper sx={{ p: 2, mb: 3 }}>
        <TextField
          fullWidth
          variant="outlined"
          placeholder="Tìm kiếm khóa học theo tên..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <SearchIcon sx={{ color: "action.active", mr: 1 }} />
              ),
            },
          }}
          size="small"
        />
      </Paper>

      <TableContainer component={Paper}>
        <Table sx={{ minWidth: 650 }} aria-label="courses table">
          <TableHead sx={{ bgcolor: "grey.100" }}>
            <TableRow>
              <TableCell sx={{ fontWeight: "bold" }}>Tiêu đề khóa học</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Danh mục</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Giá (VNĐ)</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Trạng thái</TableCell>
              <TableCell align="right" sx={{ fontWeight: "bold" }}>
                Hành động
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                  <Stack
                    direction="row"
                    spacing={1.5}
                    sx={{ justifyContent: "center", alignItems: "center" }}
                  >
                    <CircularProgress size={20} />
                    <Typography variant="body2" color="text.secondary">
                      Đang tải khóa học của bạn...
                    </Typography>
                  </Stack>
                </TableCell>
              </TableRow>
            ) : filteredCourses.length > 0 ? (
              filteredCourses.map((course) => {
                const canSubmit =
                  course.source === "backend" &&
                  (course.status === "BanNhap" || course.status === "TuChoi");
                return (
                  <TableRow key={course.id} hover>
                    <TableCell component="th" scope="row" sx={{ fontWeight: 500 }}>
                      <Typography
                        component={Link}
                        href={
                          course.source === "backend"
                            ? `/instructor/courses/${course.id}/edit`
                            : `/courses/${course.id}`
                        }
                        sx={{
                          textDecoration: "none",
                          color: "inherit",
                          fontWeight: 600,
                          "&:hover": {
                            color: "primary.main",
                            textDecoration: "underline",
                          },
                        }}
                      >
                        {course.title}
                      </Typography>
                    </TableCell>
                    <TableCell>{course.category}</TableCell>
                    <TableCell>
                      {course.price <= 0
                        ? "Miễn phí"
                        : `${course.price.toLocaleString("vi-VN")} đ`}
                    </TableCell>
                    <TableCell>
                      {mapStatusChip(course.status, course.rejectionReason)}
                    </TableCell>
                    <TableCell align="right">
                      <Stack
                        direction="row"
                        spacing={0.5}
                        sx={{ justifyContent: "flex-end", alignItems: "center" }}
                      >
                        {canSubmit && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<SendIcon />}
                            disabled={submittingId === course.id}
                            onClick={() => void handleSubmitCourse(course)}
                            sx={{ textTransform: "none", mr: 0.5 }}
                          >
                            {submittingId === course.id
                              ? "Đang gửi..."
                              : "Gửi duyệt"}
                          </Button>
                        )}
                        <Button
                          size="small"
                          variant="outlined"
                          color="secondary"
                          component={Link}
                          href={`/learn/${course.id}`}
                          startIcon={<PlayPreviewIcon />}
                          sx={{ textTransform: "none", whiteSpace: "nowrap" }}
                        >
                          Xem trước (Preview)
                        </Button>
                        <IconButton
                          color="default"
                          component={Link}
                          href={`/courses/${course.id}`}
                          title="Xem khóa học"
                        >
                          <VisibilityIcon />
                        </IconButton>
                        <IconButton
                          color="primary"
                          component={Link}
                          href={`/instructor/courses/${course.id}/edit`}
                          title="Chỉnh sửa khóa học, chương, bài giảng & video"
                        >
                          <EditIcon />
                        </IconButton>
                        <IconButton
                          color="error"
                          disabled={deletingId === course.id}
                          onClick={() => void handleDelete(course)}
                          title="Xóa"
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 3 }}>
                  <Typography color="text.secondary">
                    Chưa có khóa học nào. Hãy bấm &quot;Tạo khóa học mới&quot; để bắt đầu.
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
        onClose={() => setToast("")}
        message={toast}
      />
    </Container>
  );
}
