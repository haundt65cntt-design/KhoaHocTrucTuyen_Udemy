"use client";

import React, { useState } from "react";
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
} from "@mui/icons-material";
import Link from "next/link";

interface Course {
  id: string;
  title: string;
  category: string;
  price: number;
  status: "published" | "draft" | "pending";
  studentsCount: number;
}

const initialCourses: Course[] = [
  {
    id: "1",
    title: "Lập trình Web từ A đến Z với HTML, CSS & JavaScript",
    category: "Lập trình",
    price: 299000,
    status: "published",
    studentsCount: 120,
  },
  {
    id: "2",
    title: "UI/UX Design thực chiến: Từ ý tưởng đến sản phẩm",
    category: "Thiết kế",
    price: 349000,
    status: "published",
    studentsCount: 85,
  },
  {
    id: "3",
    title: "Next.js 15 App Router Toàn tập cho người mới",
    category: "Lập trình",
    price: 499000,
    status: "draft",
    studentsCount: 0,
  },
];

export default function InstructorCoursesPage() {
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredCourses = courses.filter((course) =>
    course.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = (id: string) => {
    if (confirm("Bạn có chắc chắn muốn xóa khóa học này không?")) {
      setCourses(courses.filter((c) => c.id !== id));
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
                    {course.title}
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
