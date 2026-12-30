import type { Metadata } from "next";
import { Suspense } from "react";
import { Box, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import CourseListing from "./course-listing";

export const metadata: Metadata = {
  title: "Khóa học | Udemy",
  description: "Tìm, lọc và sắp xếp các khóa học trực tuyến.",
};

function CoursesPageFallback() {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{
        minHeight: "75vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        px: 2,
        bgcolor: "#f7f9fa",
      }}
    >
      <Paper
        elevation={0}
        sx={{
          px: 5,
          py: 4,
          borderRadius: 3,
          border: "1px solid #d1d7dc",
          bgcolor: "#ffffff",
          textAlign: "center",
          maxWidth: 400,
          width: "100%",
        }}
      >
        <Stack spacing={2} sx={{ alignItems: "center" }}>
          <CircularProgress size={38} sx={{ color: "#5624d0" }} />
          <Typography
            variant="subtitle1"
            sx={{ fontWeight: 700, color: "#2d2f31" }}
          >
            Đang tải danh sách khóa học...
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            Hệ thống đang chuẩn bị các khóa học mới nhất dành cho bạn.
          </Typography>
        </Stack>
      </Paper>
    </Box>
  );
}

export default function CoursesPage() {
  return (
    <Suspense fallback={<CoursesPageFallback />}>
      <CourseListing />
    </Suspense>
  );
}
