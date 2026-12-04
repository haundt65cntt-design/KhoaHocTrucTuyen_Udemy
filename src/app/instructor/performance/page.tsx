"use client";

import React from "react";
import { Box, Container, Typography, Paper, Button, Stack } from "@mui/material";

export default function PerformancePage() {
  return (
    <Container maxWidth="lg" sx={{ mt: 2, mb: 4 }}>
      {/* Tiêu đề */}
      <Stack
        direction="row"
        spacing={2}
        sx={{ alignItems: "center", mb: 3 }}
      >
        <Typography variant="h4" sx={{ fontWeight: "bold", color: "#1c1d1f" }}>
          Tổng quan
        </Typography>
        <Typography
          variant="subtitle1"
          sx={{ color: "#5624d0", fontWeight: 500, cursor: "pointer" }}
        >
          Tất cả khóa học ▾
        </Typography>
      </Stack>

      {/* Thẻ thống kê (Doanh thu, Lượt ghi danh, Xếp hạng) chia 3 cột bằng CSS Grid */}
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
          <Typography
            variant="body2"
            sx={{ color: "#6a6f73", fontWeight: "bold" }}
          >
            Doanh thu
          </Typography>
          <Typography
            variant="h4"
            sx={{ fontWeight: "bold", my: 1, color: "#1c1d1f" }}
          >
            0,00 US$
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            0,00 US$ tổng doanh thu
          </Typography>
        </Paper>

        <Paper
          elevation={0}
          sx={{ p: 3, border: "1px solid #d1d7dc", borderRadius: 2 }}
        >
          <Typography
            variant="body2"
            sx={{ color: "#6a6f73", fontWeight: "bold" }}
          >
            Lượt ghi danh
          </Typography>
          <Typography
            variant="h4"
            sx={{ fontWeight: "bold", my: 1, color: "#1c1d1f" }}
          >
            0
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            0 tổng số lượt ghi danh
          </Typography>
        </Paper>

        <Paper
          elevation={0}
          sx={{ p: 3, border: "1px solid #d1d7dc", borderRadius: 2 }}
        >
          <Typography
            variant="body2"
            sx={{ color: "#6a6f73", fontWeight: "bold" }}
          >
            Xếp hạng trung bình
          </Typography>
          <Typography
            variant="h4"
            sx={{ fontWeight: "bold", my: 1, color: "#1c1d1f" }}
          >
            0,00
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            0,00 xếp hạng trung bình
          </Typography>
        </Paper>
      </Box>

      {/* Biểu đồ doanh thu giả lập */}
      <Paper
        elevation={0}
        sx={{
          p: 4,
          border: "1px solid #d1d7dc",
          borderRadius: 2,
          minHeight: 300,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: "bold", mb: 2 }}>
          Doanh thu theo thời gian
        </Typography>
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexGrow: 1,
            py: 6,
          }}
        >
          <Typography variant="body1" sx={{ color: "#6a6f73" }}>
            Không có dữ liệu để hiển thị
          </Typography>
        </Box>
        <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
          <Button
            variant="outlined"
            sx={{
              color: "#5624d0",
              borderColor: "#5624d0",
              textTransform: "none",
              fontWeight: "bold",
            }}
          >
            Xem báo cáo doanh thu ›
          </Button>
        </Box>
      </Paper>
    </Container>
  );
}
