"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  IconButton,
  Paper,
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
  Search as SearchIcon,
  Visibility as VisibilityIcon,
} from "@mui/icons-material";
import Link from "next/link";
import {
  COURSE_STATUS_META,
  computeUnifiedPlatformMetrics,
} from "../../../lib/admin-helpers";
import { deleteInstructorCourse, formatVnd } from "../../../lib/admin-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { useStudentStore } from "../../../lib/use-student-store";

export default function InstructorCoursesPage() {
  const auth = useAuthSession();
  const { store: adminStore, error } = useAdminStore();
  const { store: studentStore } = useStudentStore();
  const [searchTerm, setSearchTerm] = useState("");

  const metrics = useMemo(() => {
    if (!adminStore) return null;
    return computeUnifiedPlatformMetrics(adminStore, studentStore);
  }, [adminStore, studentStore]);

  const instructorCourses = useMemo(() => {
    if (!metrics) return [];
    const normalizedSearch = searchTerm.trim().toLowerCase();
    const userEmail = auth.user?.email?.toLowerCase();
    const userName = auth.user?.name?.toLowerCase();

    const matchingOwn = metrics.courseMetrics.filter(
      ({ course }) =>
        (userEmail && course.emailGiangVien.toLowerCase() === userEmail) ||
        (userName && course.giangVien.toLowerCase() === userName),
    );
    const source = matchingOwn.length > 0 ? matchingOwn : metrics.courseMetrics;

    return source.filter(
      ({ course }) =>
        !normalizedSearch ||
        course.tenKhoaHoc.toLowerCase().includes(normalizedSearch) ||
        course.danhMuc.toLowerCase().includes(normalizedSearch),
    );
  }, [metrics, searchTerm, auth.user]);

  const handleDelete = (id: number, title: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa khóa học "${title}" không?`)) {
      return;
    }
    deleteInstructorCourse(id);
    try {
      const raw = localStorage.getItem("instructor_created_courses");
      if (raw) {
        const savedCourses = JSON.parse(raw);
        if (Array.isArray(savedCourses)) {
          localStorage.setItem(
            "instructor_created_courses",
            JSON.stringify(
              savedCourses.filter((c) => String(c.id) !== String(id)),
            ),
          );
        }
      }
    } catch {
      // Ignore secondary cache cleanup error
    }
  };

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Alert severity="error">{error}</Alert>
      </Container>
    );
  }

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
          <Typography variant="body2" color="text.secondary">
            Quản lý các khóa học giảng dạy, giá bán và lượt ghi danh của bạn.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          component={Link}
          href="/instructor/courses/create"
          sx={{
            textTransform: "none",
            fontWeight: "bold",
            bgcolor: "#5624d0",
            "&:hover": { bgcolor: "#401b9c" },
          }}
        >
          Tạo khóa học mới
        </Button>
      </Stack>

      <Paper elevation={0} sx={{ p: 2, mb: 3, border: "1px solid #d1d7dc" }}>
        <TextField
          fullWidth
          variant="outlined"
          placeholder="Tìm kiếm khóa học theo tên hoặc danh mục..."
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

      <TableContainer component={Paper} elevation={0} sx={{ border: "1px solid #d1d7dc" }}>
        <Table sx={{ minWidth: 650 }} aria-label="courses table">
          <TableHead sx={{ bgcolor: "#f8f9fb" }}>
            <TableRow>
              <TableCell sx={{ fontWeight: "bold" }}>Tiêu đề khóa học</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Danh mục</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Giá bán</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Ghi danh (Đã duyệt)</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Trạng thái Admin</TableCell>
              <TableCell align="right" sx={{ fontWeight: "bold" }}>
                Hành động
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {instructorCourses.length > 0 ? (
              instructorCourses.map(({ course, paidEnrollments }) => {
                const statusMeta = COURSE_STATUS_META[course.trangThai];
                return (
                  <TableRow key={course.id} hover>
                    <TableCell component="th" scope="row">
                      <Typography
                        component={Link}
                        href={course.id <= 6 ? `/courses/${course.id}` : "#"}
                        sx={{
                          textDecoration: "none",
                          color: "inherit",
                          fontWeight: 600,
                          "&:hover": {
                            color: "#5624d0",
                            textDecoration: "underline",
                          },
                        }}
                      >
                        {course.tenKhoaHoc}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                        GV: {course.giangVien} · {course.soBaiHoc} bài học
                      </Typography>
                      {course.trangThai === "TuChoi" && course.lyDoTuChoi && (
                        <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5 }}>
                          Lý do từ chối: {course.lyDoTuChoi}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{course.danhMuc}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>
                      {formatVnd(course.giaKhuyenMai ?? course.giaGoc)}
                    </TableCell>
                    <TableCell>{paidEnrollments}</TableCell>
                    <TableCell>
                      <Chip
                        label={statusMeta.label}
                        color={statusMeta.color}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
                      {course.id <= 6 && (
                        <Tooltip title="Xem trang khóa học">
                          <IconButton
                            color="default"
                            component={Link}
                            href={`/courses/${course.id}`}
                          >
                            <VisibilityIcon />
                          </IconButton>
                        </Tooltip>
                      )}
                      <Tooltip title="Xóa khóa học">
                        <IconButton
                          color="error"
                          onClick={() => handleDelete(course.id, course.tenKhoaHoc)}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                  <Typography color="text.secondary">
                    Không tìm thấy khóa học nào phù hợp.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
}
