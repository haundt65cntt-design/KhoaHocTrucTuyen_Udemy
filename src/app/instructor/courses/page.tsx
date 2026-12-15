"use client";

import React, { useEffect, useState } from "react";

import {
  Box,
  Button,
  Container,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Chip,
  IconButton,
  TextField,
  Stack,
} from "@mui/material";
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Visibility as VisibilityIcon,
} from "@mui/icons-material";
import Link from "next/link";
import { useAuthSession } from "../../../lib/use-auth-session";
import {
  INSTRUCTOR_COURSES_EVENT,
  type StoredInstructorCourse,
} from "../../../lib/use-catalog-courses";

interface Course {
  id: string;
  ownerId?: number;
  title: string;
  category: string;
  price: number;
  status: "published" | "draft" | "pending";
  studentsCount: number;
}

export default function InstructorCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loadedOwnerId, setLoadedOwnerId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const auth = useAuthSession();
  const ownerId = auth.user?.id;

  useEffect(() => {
    if (ownerId === undefined) {
      return;
    }

    const loadOwnedCourses = () => {
      try {
        const raw = localStorage.getItem("instructor_created_courses");
        const savedCourses: unknown = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(savedCourses)) {
          setCourses([]);
          setLoadedOwnerId(ownerId);
          return;
        }

        const ownedCourses = savedCourses
          .filter(
            (item): item is StoredInstructorCourse =>
              Boolean(item) &&
              typeof item === "object" &&
              "id" in item &&
              "ownerId" in item &&
              item.ownerId === ownerId,
          )
          .map((item): Course => {
            const status: Course["status"] =
              item.status === "draft" || item.status === "pending"
                ? item.status
                : "published";
            return {
              id: String(item.id),
              ownerId: item.ownerId,
              title: item.title ?? "Khóa học chưa có tiêu đề",
              category: item.category ?? "Lập trình",
              price: Number(item.price) || 0,
              status,
              studentsCount: Number(item.studentsCount) || 0,
            };
          });
        setCourses(ownedCourses);
        setLoadedOwnerId(ownerId);
      } catch (err) {
        console.error("Không đọc được khóa học từ localStorage:", err);
        setCourses([]);
        setLoadedOwnerId(ownerId);
      }
    };

    loadOwnedCourses();
    window.addEventListener(INSTRUCTOR_COURSES_EVENT, loadOwnedCourses);
    return () =>
      window.removeEventListener(INSTRUCTOR_COURSES_EVENT, loadOwnedCourses);
  }, [ownerId]);

  const visibleCourses = loadedOwnerId === ownerId ? courses : [];
  const filteredCourses = visibleCourses.filter((course) =>
    course.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = (id: string) => {
    if (ownerId === undefined || loadedOwnerId !== ownerId) {
      return;
    }

    if (confirm("Bạn có chắc chắn muốn xóa khóa học này không?")) {
      setCourses((prev) => prev.filter((c) => c.id !== id));
      try {
        const raw = localStorage.getItem("instructor_created_courses");
        if (raw) {
          const savedCourses = JSON.parse(raw);
          if (Array.isArray(savedCourses)) {
            localStorage.setItem(
              "instructor_created_courses",
              JSON.stringify(
                savedCourses.filter(
                  (course) =>
                    !(
                      course &&
                      typeof course === "object" &&
                      "ownerId" in course &&
                      course.ownerId === ownerId &&
                      "id" in course &&
                      String(course.id) === String(id)
                    )
                )
              )
            );
            window.dispatchEvent(new Event(INSTRUCTOR_COURSES_EVENT));
          }
        }
      } catch (err) {
        console.error("Lỗi khi xóa khóa học khỏi localStorage:", err);
      }
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      {/* Tiêu đề và nút Tạo khóa học */}
      <Stack
        direction="row"
        sx={{
          justifyContent: "space-between",
          alignItems: "center",
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: "bold" }}>
            Quản lý Khóa học
          </Typography>

          <Typography variant="body2" color="text.secondary">
            Tạo, chỉnh sửa và quản lý các khóa học giảng dạy của bạn
          </Typography>
        </Box>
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

      {/* Thanh tìm kiếm */}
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

      {/* Bảng danh sách khóa học */}
      <TableContainer component={Paper}>
        <Table sx={{ minWidth: 650 }} aria-label="courses table">
          <TableHead sx={{ bgcolor: "grey.100" }}>
            <TableRow>
              <TableCell sx={{ fontWeight: "bold" }}>Tiêu đề khóa học</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Danh mục</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Giá (VNĐ)</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Học viên</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Trạng thái</TableCell>
              <TableCell align="right" sx={{ fontWeight: "bold" }}>
                Hành động
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredCourses.length > 0 ? (
              filteredCourses.map((course) => (
                <TableRow key={course.id} hover>
                  <TableCell component="th" scope="row" sx={{ fontWeight: 500 }}>
                    <Typography
                      component={Link}
                      href={`/courses/${course.id}`}
                      sx={{
                        textDecoration: "none",
                        color: "inherit",
                        fontWeight: 500,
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
                    {course.price.toLocaleString("vi-VN")} đ
                  </TableCell>
                  <TableCell>{course.studentsCount}</TableCell>
                  <TableCell>
                    {course.status === "published" && (
                      <Chip label="Đã xuất bản" color="success" size="small" />
                    )}
                    {course.status === "draft" && (
                      <Chip label="Bản nháp" color="default" size="small" />
                    )}
                    {course.status === "pending" && (
                      <Chip label="Chờ duyệt" color="warning" size="small" />
                    )}
                  </TableCell>
                  <TableCell align="right">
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
                      title="Chỉnh sửa"
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      color="error"
                      onClick={() => handleDelete(course.id)}
                      title="Xóa"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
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
