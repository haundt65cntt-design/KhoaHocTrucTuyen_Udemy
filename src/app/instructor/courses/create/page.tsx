"use client";

import React, { useState } from "react";
import {
  Box,
  Button,
  Container,
  Paper,
  TextField,
  Typography,
  Stack,
  MenuItem,
} from "@mui/material";
import { Save as SaveIcon, ArrowBack as ArrowBackIcon } from "@mui/icons-material";
import Link from "next/link";
import { useRouter } from "next/navigation";

const categories = [
  "Lập trình",
  "Thiết kế",
  "Kinh doanh",
  "Marketing",
  "Phát triển bản thân",
];

export default function CreateCoursePage() {
  const router = useRouter();
  
  const [formData, setFormData] = useState({
    title: "",
    category: "Lập trình",
    price: "",
    description: "",
    thumbnail: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Dữ liệu khóa học mới:", formData);
    alert("Tạo khóa học thành công!");
    router.push("/instructor/courses");
  };

  return (
    <Container maxWidth="md" sx={{ mt: 4, mb: 4 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        component={Link}
        href="/instructor/courses"
        sx={{ mb: 2, textTransform: "none" }}
      >
        Quay lại danh sách khóa học
      </Button>

      <Typography variant="h4" sx={{ fontWeight: "bold", mb: 3 }}>
        Tạo Khóa học Mới
      </Typography>

      <Paper component="form" onSubmit={handleSubmit} sx={{ p: 4 }}>
        <Stack spacing={3}>
          <TextField
            fullWidth
            label="Tiêu đề khóa học"
            name="title"
            value={formData.title}
            onChange={handleChange}
            required
            placeholder="Ví dụ: Lập trình Next.js 15 Từ Gốc Đến Nâng Cao"
          />

          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              select
              fullWidth
              label="Danh mục"
              name="category"
              value={formData.category}
              onChange={handleChange}
            >
              {categories.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              label="Giá khóa học (VNĐ)"
              name="price"
              type="number"
              value={formData.price}
              onChange={handleChange}
              required
              placeholder="Ví dụ: 299000"
            />
          </Stack>

          <TextField
            fullWidth
            label="Đường dẫn ảnh bìa (Thumbnail URL)"
            name="thumbnail"
            value={formData.thumbnail}
            onChange={handleChange}
            placeholder="https://example.com/image.jpg"
          />

          <TextField
            fullWidth
            multiline
            rows={4}
            label="Mô tả chi tiết khóa học"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Nhập nội dung giới thiệu chi tiết về khóa học..."
          />

          <Stack 
            direction="row" 
            spacing={2} 
            sx={{ justifyContent: "flex-end", mt: 2 }}
          >
            <Button
              variant="outlined"
              component={Link}
              href="/instructor/courses"
              sx={{ textTransform: "none" }}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={<SaveIcon />}
              sx={{ textTransform: "none", fontWeight: "bold" }}
            >
              Lưu và tạo khóa học
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Container>
  );
}
