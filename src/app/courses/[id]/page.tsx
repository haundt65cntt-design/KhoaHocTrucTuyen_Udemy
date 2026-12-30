"use client";

import React, { Suspense } from "react";
import { Box, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import { notFound, useParams } from "next/navigation";
import CourseDetail from "./course-detail";
import { useResolvedCourse } from "../../../lib/use-catalog-courses";

function CourseLoadingState() {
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
            Đang tải thông tin khóa học...
          </Typography>
          <Typography variant="body2" sx={{ color: "#6a6f73" }}>
            Hệ thống đang chuẩn bị nội dung và đánh giá khóa học.
          </Typography>
        </Stack>
      </Paper>
    </Box>
  );
}

function CourseContentInner() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");
  const { course, details, resolvedMedia, ready } = useResolvedCourse(id);

  if (!id) {
    notFound();
  }

  if (!ready && (!course || !details)) {
    return <CourseLoadingState />;
  }

  if (!course || !details) {
    notFound();
  }

  return (
    <CourseDetail
      course={course}
      details={details}
      resolvedMedia={resolvedMedia}
    />
  );
}

export default function CoursePage() {
  return (
    <Suspense fallback={<CourseLoadingState />}>
      <CourseContentInner />
    </Suspense>
  );
}
