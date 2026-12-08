"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import {
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CourseDetail from "./course-detail";
import styles from "./course-detail.module.css";
import { courseDetails, courses } from "../../../lib/course-catalog";
import { getMediaBlob } from "../../../lib/media-store";

interface LectureItem {
  id: string;
  title: string;
  duration: string;
  type: "video" | "article";
  isPreview: boolean;
  videoUrl?: string;
  videoFileName?: string;
  videoPreviewUrl?: string;
}

interface SectionItem {
  id: string;
  title: string;
  lectures: LectureItem[];
}

interface StoredCourse {
  id: string | number;
  title: string;
  subtitle?: string;
  category?: string;
  language?: string;
  level?: string;
  price?: number;
  originalPrice?: number;
  thumbnailUrl?: string;
  previewVideoUrl?: string;
  description?: string;
  learningOutcomes?: string[];
  requirements?: string[];
  targetAudiences?: string[];
  sections?: SectionItem[];
}

function LocalCourseDetail({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<StoredCourse | null>(null);
  const [checked, setChecked] = useState(false);
  const [resolvedMedia, setResolvedMedia] = useState<Record<string, string>>({});
  const [missingMediaKeys, setMissingMediaKeys] = useState<string[]>([]);

  useEffect(() => {
    let disposed = false;
    const objectUrls: string[] = [];

    const loadCourse = async () => {
      try {
        const raw = localStorage.getItem("instructor_created_courses");
        const list = raw ? JSON.parse(raw) : [];
        const found = Array.isArray(list)
          ? list.find((item) => String(item?.id) === String(courseId)) ?? null
          : null;

        setCourse(found);

        if (found) {
          const mediaKeys = new Set<string>();
          found.sections?.forEach((section: SectionItem) =>
            section.lectures?.forEach((lecture: LectureItem) => {
              if (lecture.videoUrl?.startsWith("media:")) {
                mediaKeys.add(lecture.videoUrl);
              }
            })
          );

          const resolvedEntries = await Promise.all(
            [...mediaKeys].map(async (key) => {
              const blob = await getMediaBlob(key);
              if (!blob) return [key, ""] as const;
              const objectUrl = URL.createObjectURL(blob);
              objectUrls.push(objectUrl);
              return [key, objectUrl] as const;
            })
          );

          if (!disposed) {
            setResolvedMedia(Object.fromEntries(resolvedEntries));
            setMissingMediaKeys(
              resolvedEntries
                .filter(([, objectUrl]) => !objectUrl)
                .map(([key]) => key)
            );
          }
        }
      } catch (err) {
        console.error("Không đọc được khóa học hoặc media:", err);
        setCourse(null);
      } finally {
        if (!disposed) setChecked(true);
      }
    };

    loadCourse();

    return () => {
      disposed = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [courseId]);

  const resolveMediaUrl = (value?: string) =>
    value?.startsWith("media:")
      ? resolvedMedia[value] || ""
      : value?.startsWith("blob:")
        ? ""
        : value || "";

  const isMissingSavedMedia = (value?: string) =>
    Boolean(value?.startsWith("media:") && missingMediaKeys.includes(value));

  if (!checked) {
    return (
      <main className={styles.main}>
        <p role="status">Đang tải thông tin khóa học...</p>
      </main>
    );
  }

  if (!course) {
    notFound();
  }

  return (
    <Box sx={{ bgcolor: "#f7f9fa", minHeight: "100vh", pb: 6 }}>
      <Box sx={{ bgcolor: "#1c1d1f", color: "#fff", py: 4 }}>
        <Container maxWidth="lg">
          <Button
            component={Link}
            href="/instructor/courses"
            startIcon={<ArrowBackIcon />}
            sx={{
              color: "#cec0fc",
              borderColor: "rgba(255,255,255,0.25)",
              mb: 2,
              textTransform: "none",
            }}
            variant="outlined"
            size="small"
          >
            Quay lại Quản lý Khóa học
          </Button>

          <Stack spacing={1.5} sx={{ maxWidth: 820 }}>
            <Stack
              direction="row"
              spacing={1}
              sx={{ flexWrap: "wrap", alignItems: "center" }}
            >
              {course.category && (
                <Chip
                  label={course.category}
                  size="small"
                  sx={{ bgcolor: "#a435f0", color: "#fff", fontWeight: 600 }}
                />
              )}
              {course.level && (
                <Chip
                  label={course.level}
                  size="small"
                  sx={{ bgcolor: "rgba(255,255,255,0.14)", color: "#fff" }}
                />
              )}
              {course.language && (
                <Chip
                  label={course.language}
                  size="small"
                  sx={{ bgcolor: "rgba(255,255,255,0.14)", color: "#fff" }}
                />
              )}
            </Stack>

            <Typography
              variant="h4"
              sx={{ fontWeight: "bold", lineHeight: 1.25 }}
            >
              {course.title}
            </Typography>

            {course.subtitle && (
              <Typography variant="subtitle1" sx={{ color: "#d1d7dc" }}>
                {course.subtitle}
              </Typography>
            )}

            <Typography
              variant="h6"
              sx={{ color: "#eceb98", fontWeight: "bold", pt: 0.5 }}
            >
              {Number(course.price || 0).toLocaleString("vi-VN")} đ
            </Typography>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ mt: 3 }}>
        <Paper sx={{ p: 3 }}>
          <Stack spacing={3}>
            {course.description && (
              <>
                <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                  Mô tả khóa học
                </Typography>
                <Typography sx={{ whiteSpace: "pre-line" }}>
                  {course.description}
                </Typography>
              </>
            )}

            {Array.isArray(course.sections) && course.sections.length > 0 && (
              <>
                {course.description && <Divider />}
                <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                  Nội dung khóa học
                </Typography>
                <Stack spacing={2}>
                  {course.sections.map((sec, sIdx) => (
                    <Paper key={sec.id || sIdx} variant="outlined" sx={{ p: 2 }}>
                      <Typography sx={{ fontWeight: "bold", mb: 1 }}>
                        Phần {sIdx + 1}: {sec.title}
                      </Typography>
                      <Stack spacing={1.5}>
                        {sec.lectures?.map((lec, lIdx) => (
                          <Box key={lec.id || lIdx}>
                            <Typography variant="body2">
                              Bài {lIdx + 1}: {lec.title || "(Chưa đặt tên)"} —{" "}
                              <strong>{lec.duration}</strong>
                            </Typography>
                            {(lec.videoPreviewUrl || lec.videoUrl) &&
                              resolveMediaUrl(lec.videoUrl || lec.videoPreviewUrl) && (
                                <Box
                                  component="video"
                                  src={resolveMediaUrl(
                                    lec.videoUrl || lec.videoPreviewUrl
                                  )}
                                  controls
                                  sx={{
                                    mt: 0.5,
                                    maxWidth: 360,
                                    maxHeight: 200,
                                    borderRadius: 1,
                                    bgcolor: "black",
                                  }}
                                />
                              )}
                            {(isMissingSavedMedia(lec.videoUrl) ||
                              lec.videoUrl?.startsWith("blob:") ||
                              lec.videoPreviewUrl?.startsWith("blob:")) && (
                              <Typography color="text.secondary" variant="caption">
                                Video bài học không còn khả dụng sau khi tải lại. Vui lòng tải lại video.
                              </Typography>
                            )}
                          </Box>
                        ))}
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              </>
            )}
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

function CourseContentInner() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");
  const numericId = Number(id);

  if (Number.isSafeInteger(numericId)) {
    const course = courses.find((item) => item.id === numericId);
    const details = course ? courseDetails[course.id] : undefined;

    if (course && details) {
      return <CourseDetail course={course} details={details} />;
    }
  }

  if (!id) {
    notFound();
  }

  return <LocalCourseDetail courseId={id} />;
}

export default function CoursePage() {
  return (
    <Suspense
      fallback={
        <main className={styles.main}>
          <p role="status">Đang tải thông tin khóa học...</p>
        </main>
      }
    >
      <CourseContentInner />
    </Suspense>
  );
}
