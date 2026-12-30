"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  Add as AddIcon,
  ArrowBack as ArrowBackIcon,
  CloudUpload as CloudUploadIcon,
  Delete as DeleteIcon,
  Save as SaveIcon,
  VideoLibrary as VideoIcon,
} from "@mui/icons-material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  compressImageToDataUrl,
  saveMedia,
} from "../../../../lib/media-store";
import { slugifyVietnamese } from "../../../../lib/admin-store";
import { useAuthSession } from "../../../../lib/use-auth-session";
import {
  blobToCompactDataUrl,
  INSTRUCTOR_COURSES_EVENT,
  INSTRUCTOR_COURSES_KEY,
  saveCourseCurriculumCache,
  saveCourseExtraDetails,
  syncCourseMetaToServer,
  type StoredInstructorCourse,
} from "../../../../lib/use-catalog-courses";
import {
  ApiRequestError,
  getFriendlyApiErrorMessage,
} from "../../../../services/api";
import {
  getCategories,
  type BackendCategory,
} from "../../../../services/categories-api";
import { createCourseApi } from "../../../../services/courses-api";
import {
  createCourseSection,
  createSectionLesson,
  type BackendLesson,
  type BackendSection,
} from "../../../../services/curriculum-api";
import {
  uploadAndProcessLessonVideo,
  type VideoStatus,
} from "../../../../services/vod-api";

const categories = [
  "Phát triển/Lập trình",
  "Kinh doanh",
  "Tài chính & Kế toán",
  "CNTT & Phần mềm",
  "Năng suất văn phòng",
  "Phát triển cá nhân",
  "Thiết kế",
  "Marketing",
  "Phong cách sống",
  "Nhiếp ảnh & Video",
  "Sức khỏe & Thể dục",
  "Âm nhạc",
  "Giảng dạy & Học thuật",
];

interface LectureItem {
  id: string;
  videoStatus?: VideoStatus;
  uploadProgress?: number;
  vodError?: string;
  title: string;
  duration: string;
  type: "video" | "article";
  isPreview: boolean;
  videoUrl: string;
  textContent?: string;
  videoFileName?: string;
  videoPreviewUrl?: string;
  videoFile?: File;
}

interface SectionItem {
  id: string;
  title: string;
  lectures: LectureItem[];
}

export default function CreateCoursePage() {
  const router = useRouter();
  const auth = useAuthSession();

  const [backendCategories, setBackendCategories] = useState<BackendCategory[]>(
    [],
  );
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    maDanhMuc: 1,
    category: "Lập trình",
    language: "Tiếng Việt",
    level: "Co ban",
    price: "",
    originalPrice: "",
    coverImageUrl: "",
    description: "",
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveStatusText, setSaveStatusText] = useState("");
  const [saveUploadPercent, setSaveUploadPercent] = useState<number | null>(
    null,
  );
  const [saveError, setSaveError] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState("");

  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then((list) => {
        if (cancelled || list.length === 0) return;
        setBackendCategories(list);
        setFormData((prev) => {
          const matched = list.find((c) => c.maDanhMuc === prev.maDanhMuc) ?? list[0];
          return {
            ...prev,
            maDanhMuc: matched.maDanhMuc,
            category: matched.tenDanhMuc,
          };
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (thumbnailPreviewUrl) {
        URL.revokeObjectURL(thumbnailPreviewUrl);
      }
    };
  }, [thumbnailPreviewUrl]);

  const handleThumbnailSelect = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSaveError("Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP...).");
      return;
    }

    setSaveError("");
    if (thumbnailPreviewUrl) {
      URL.revokeObjectURL(thumbnailPreviewUrl);
    }
    setThumbnailFile(file);
    setThumbnailPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveThumbnail = () => {
    if (thumbnailPreviewUrl) {
      URL.revokeObjectURL(thumbnailPreviewUrl);
    }
    setThumbnailFile(null);
    setThumbnailPreviewUrl("");
  };

  const [learningOutcomes, setLearningOutcomes] = useState<string[]>([""]);
  const [requirements, setRequirements] = useState<string[]>([""]);
  const [targetAudiences, setTargetAudiences] = useState<string[]>([""]);

  const [sections, setSections] = useState<SectionItem[]>([
    {
      id: "sec-1",
      title: "Giới thiệu về giảng viên & khóa học",
      lectures: [
        {
          id: "lec-1",
          title: "Giới thiệu khóa học",
          duration: "03:00",
          type: "video",
          isPreview: true,
          videoUrl: "",
          textContent: "",
          videoFileName: "",
          videoPreviewUrl: "",
        },
      ],
    },
  ]);

  const handleListChange = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
    value: string
  ) => {
    const updated = [...list];
    updated[index] = value;
    setter(updated);
  };

  const handleAddListItem = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter([...list, ""]);
  };

  const handleRemoveListItem = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number
  ) => {
    if (list.length === 1) return;
    setter(list.filter((_, i) => i !== index));
  };

  const handleAddSection = () => {
    setSections((prev) => [
      ...prev,
      {
        id: `sec-${Date.now()}`,
        title: `Phần ${prev.length + 1}: `,
        lectures: [
          {
            id: `lec-${Date.now()}`,
            title: "",
            duration: "05:00",
            type: "video",
            isPreview: false,
            videoUrl: "",
            videoFileName: "",
            videoPreviewUrl: "",
          },
        ],
      },
    ]);
  };

  const handleRemoveSection = (sectionId: string) => {
    setSections((prev) => {
      if (prev.length === 1) return prev;
      return prev.filter((s) => s.id !== sectionId);
    });
  };

  const handleSectionTitleChange = (sectionId: string, title: string) => {
    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, title } : s))
    );
  };

  const handleAddLecture = (sectionId: string) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId
          ? {
            ...s,
            lectures: [
              ...s.lectures,
              {
                id: `lec-${Date.now()}`,
                title: "",
                duration: "05:00",
                type: "video",
                isPreview: false,
                videoUrl: "",
                videoFileName: "",
                videoPreviewUrl: "",
              },
            ],
          }
          : s
      )
    );
  };

  const handleRemoveLecture = (sectionId: string, lectureId: string) => {
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== sectionId || s.lectures.length === 1) return s;
        return {
          ...s,
          lectures: s.lectures.filter((l) => l.id !== lectureId),
        };
      })
    );
  };

  const handleLectureChange = <K extends keyof LectureItem>(
    sectionId: string,
    lectureId: string,
    field: K,
    value: LectureItem[K]
  ) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId
          ? {
            ...s,
            lectures: s.lectures.map((l) =>
              l.id === lectureId ? { ...l, [field]: value } : l
            ),
          }
          : s
      )
    );
  };

  const lecturePreviewUrlsRef = useRef<string[]>([]);

  const handleVideoFileChange = (
    sectionId: string,
    lectureId: string,
    file?: File
  ) => {
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    lecturePreviewUrlsRef.current.push(previewUrl);
    const tempVideo = document.createElement("video");
    tempVideo.preload = "metadata";

    setSections((prev) =>
      prev.map((section) =>
        section.id === sectionId
          ? {
            ...section,
            lectures: section.lectures.map((lecture) => {
              if (lecture.id !== lectureId) return lecture;
              if (lecture.videoPreviewUrl?.startsWith("blob:")) {
                URL.revokeObjectURL(lecture.videoPreviewUrl);
              }
              return {
                ...lecture,
                videoFileName: file.name,
                videoFile: file,
                videoUrl: "",
                videoPreviewUrl: previewUrl,
                vodError: "",
                duration: "00:00",
                title: lecture.title.trim()
                  ? lecture.title
                  : file.name.replace(/\.[^/.]+$/, ""),
              };
            }),
          }
          : section
      )
    );

    const cleanupTempVideo = () => {
      tempVideo.onloadedmetadata = null;
      tempVideo.onerror = null;
      tempVideo.removeAttribute("src");
      tempVideo.load();
    };

    tempVideo.onloadedmetadata = () => {
      const totalSeconds = Math.floor(tempVideo.duration || 0);
      const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
      const secs = String(totalSeconds % 60).padStart(2, "0");
      const formattedDuration =
        totalSeconds > 0 ? `${mins}:${secs}` : "00:00";
      const hasNoVideoTrack =
        tempVideo.videoWidth === 0 || tempVideo.videoHeight === 0;

      setSections((prev) =>
        prev.map((s) =>
          s.id === sectionId
            ? {
              ...s,
              lectures: s.lectures.map((l) =>
                l.id === lectureId && l.videoFile === file
                  ? {
                    ...l,
                    duration: formattedDuration,
                    vodError: hasNoVideoTrack
                      ? "Cảnh báo: Trình duyệt không giải mã được hình ảnh của video này (thường do codec H.265/HEVC hoặc định dạng không hỗ trợ), khi phát sẽ bị màn hình đen. Nên chuyển sang MP4 (H.264)."
                      : "",
                  }
                  : l
              ),
            }
            : s
        )
      );
      cleanupTempVideo();
    };
    tempVideo.onerror = () => {
      setSections((prev) =>
        prev.map((s) =>
          s.id === sectionId
            ? {
              ...s,
              lectures: s.lectures.map((l) =>
                l.id === lectureId && l.videoFile === file
                  ? {
                    ...l,
                    vodError:
                      "Không thể đọc tệp video này trên trình duyệt. Vui lòng chọn tệp MP4 (H.264) hợp lệ.",
                  }
                  : l
              ),
            }
            : s
        )
      );
      cleanupTempVideo();
    };
    tempVideo.src = previewUrl;
  };

  const pollTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = pollTimersRef.current;
    const previewUrls = lecturePreviewUrlsRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  const parseDurationToSeconds = (value: string) => {
    const parts = value.split(":").map((part) => Number(part.trim()));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return undefined;
  };

  const patchLectureState = (
    sectionId: string,
    lectureId: string,
    patch: Partial<LectureItem>,
  ) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              lectures: s.lectures.map((l) =>
                l.id === lectureId ? { ...l, ...patch } : l,
              ),
            }
          : s,
      ),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError("");
    setSaveStatusText("");
    setSaveUploadPercent(null);

    if (!auth.user || auth.user.role !== "GiangVien") {
      setSaveError("Vui lòng đăng nhập bằng tài khoản giảng viên để tạo khóa học.");
      return;
    }

    const title = formData.title.trim();
    if (!title || title.length > 255) {
      setSaveError("Tiêu đề khóa học không được rỗng và tối đa 255 ký tự.");
      return;
    }

    const baseSlug =
      formData.slug.trim() || slugifyVietnamese(title) || `khoa-hoc-${Date.now()}`;
    const salePrice = Number(formData.price) || 0;
    const origPrice = Number(formData.originalPrice) || salePrice;

    setIsSaving(true);

    try {
      // Bước 1: Tạo khóa học để lấy courseId
      setSaveStatusText("Đang tạo thông tin khóa học...");
      let resolvedCoverUrl = formData.coverImageUrl.trim() || undefined;
      if (!resolvedCoverUrl && thumbnailFile) {
        resolvedCoverUrl = await compressImageToDataUrl(thumbnailFile).catch(
          () => undefined,
        );
      }
      let createdCourse;
      try {
        try {
          createdCourse = await createCourseApi({
            tenKhoaHoc: title,
            maDanhMuc: formData.maDanhMuc,
            duongDan: `${baseSlug}-${Date.now().toString().slice(-4)}`,
            moTaNgan: formData.description.trim().slice(0, 200) || title,
            moTaChiTiet: formData.description.trim() || title,
            anhBia: resolvedCoverUrl,
            giaGoc: origPrice,
            giaKhuyenMai: salePrice,
            trinhDo: formData.level,
          });
        } catch (coverErr) {
          if (
            resolvedCoverUrl?.startsWith("data:image/") &&
            coverErr instanceof ApiRequestError &&
            coverErr.status === 400
          ) {
            createdCourse = await createCourseApi({
              tenKhoaHoc: title,
              maDanhMuc: formData.maDanhMuc,
              duongDan: `${baseSlug}-${Date.now().toString().slice(-4)}`,
              moTaNgan: formData.description.trim().slice(0, 200) || title,
              moTaChiTiet: formData.description.trim() || title,
              giaGoc: origPrice,
              giaKhuyenMai: salePrice,
              trinhDo: formData.level,
            });
          } else {
            throw coverErr;
          }
        }
      } catch (createErr) {
        const isBackendUnavailable =
          createErr instanceof TypeError ||
          (createErr instanceof Error &&
            createErr.message === "Failed to fetch") ||
          (createErr instanceof ApiRequestError && createErr.status === 404);

        if (!isBackendUnavailable) {
          throw createErr;
        }

        // Lưu cục bộ khi backend khóa học chưa khởi chạy
        const localCourseId = String(Date.now());
        setSaveStatusText("Máy chủ API chưa sẵn sàng, đang lưu khóa học cục bộ...");
        let localThumbnailUrl = formData.coverImageUrl.trim();
        if (thumbnailFile) {
          localThumbnailUrl = `media:thumbnail:${localCourseId}`;
          await saveMedia(localThumbnailUrl, thumbnailFile);
        }

        const savedSections = await Promise.all(
          sections.map(async (section) => ({
            ...section,
            lectures: await Promise.all(
              section.lectures.map(async (lecture) => {
                let videoUrl = lecture.videoUrl;
                if (lecture.type === "video" && lecture.videoFile) {
                  videoUrl = `media:lecture:${localCourseId}:${lecture.id}`;
                  await saveMedia(videoUrl, lecture.videoFile);
                }
                return {
                  id: lecture.id,
                  title: lecture.title,
                  duration: lecture.duration,
                  type: lecture.type,
                  isPreview: lecture.isPreview,
                  videoUrl,
                  videoFileName: lecture.videoFileName,
                };
              }),
            ),
          })),
        );

        const newLocalCourse: StoredInstructorCourse = {
          id: localCourseId,
          ownerId: auth.user.id,
          ownerEmail: auth.user.email,
          instructor: auth.user.name,
          thumbnailUrl: localThumbnailUrl,
          title,
          category: formData.category,
          language: formData.language,
          level: formData.level,
          price: salePrice,
          originalPrice: origPrice,
          description: formData.description.trim() || title,
          learningOutcomes: learningOutcomes.filter(
            (item) => item.trim() !== "",
          ),
          requirements: requirements.filter((item) => item.trim() !== ""),
          targetAudiences: targetAudiences.filter((item) => item.trim() !== ""),
          sections: savedSections,
          status: "published",
          studentsCount: 0,
        };

        const raw = localStorage.getItem(INSTRUCTOR_COURSES_KEY);
        const existing: unknown = raw ? JSON.parse(raw) : [];
        const updatedList = Array.isArray(existing)
          ? [newLocalCourse, ...existing]
          : [newLocalCourse];
        localStorage.setItem(
          INSTRUCTOR_COURSES_KEY,
          JSON.stringify(updatedList),
        );
        window.dispatchEvent(new Event(INSTRUCTOR_COURSES_EVENT));
        setSaveStatusText("Đã lưu khóa học cục bộ! Đang chuyển trang...");
        setIsSaving(false);
        router.push("/instructor/courses");
        return;
      }
      const courseId = createdCourse.maKhoaHoc;

      saveCourseExtraDetails(courseId, {
        learningOutcomes,
        requirements,
        targetAudiences,
      });

      if (thumbnailFile) {
        await saveMedia(
          `media:thumbnail:${courseId}`,
          thumbnailFile,
        ).catch(() => {});
        const compactThumb = await blobToCompactDataUrl(thumbnailFile);
        if (compactThumb) {
          void syncCourseMetaToServer(courseId, {
            thumbnailDataUrl: compactThumb,
          });
        }
        window.dispatchEvent(new Event(INSTRUCTOR_COURSES_EVENT));
      }

      let globalLessonOrder = 0;
      const createdSectionsList: BackendSection[] = [];
      const createdLessonsMap = new Map<number, BackendLesson[]>();

      // Bước 2: Lặp qua từng chương, tạo section để lấy sectionId
      for (let secIndex = 0; secIndex < sections.length; secIndex++) {
        const sec = sections[secIndex];
        const secTitle = sec.title.trim() || `Chương ${secIndex + 1}`;
        setSaveStatusText(
          `Đang tạo chương ${secIndex + 1}/${sections.length}: ${secTitle}...`,
        );

        const createdSec = await createCourseSection(courseId, {
          tenChuong: secTitle,
          thuTu: secIndex + 1,
        });
        const sectionId = createdSec.maChuongHoc;
        createdSectionsList.push(createdSec);
        const sectionLessons: BackendLesson[] = [];
        createdLessonsMap.set(sectionId, sectionLessons);

        // Bước 3: Lặp qua từng bài học thuộc chương đó để lấy lessonId
        for (let lecIndex = 0; lecIndex < sec.lectures.length; lecIndex++) {
          const lec = sec.lectures[lecIndex];
          globalLessonOrder += 1;
          const lecNumber = globalLessonOrder;
          const lecTitle = lec.title.trim() || `Bài giảng ${lecIndex + 1}`;
          const durationSec = parseDurationToSeconds(lec.duration) ?? 0;

          setSaveStatusText(`Đang tạo bài ${lecNumber}: ${lecTitle}...`);

          const createdLesson = await createSectionLesson(sectionId, {
            tenBaiHoc: lecTitle,
            loaiBaiHoc: lec.type === "article" ? "VanBan" : "Video",
            thuTu: lecIndex + 1,
            thoiLuongGiay: durationSec,
            duongDanNoiDung:
              lec.videoUrl && !lec.videoUrl.startsWith("media:")
                ? lec.videoUrl
                : undefined,
            noiDungVanBan: lec.textContent?.trim()
              ? lec.textContent.trim()
              : lec.type === "article"
                ? lecTitle
                : undefined,
            laBaiHocXemThu: Boolean(lec.isPreview),
            batBuocHoanThanh: true,
          });
          sectionLessons.push(createdLesson);
          saveCourseCurriculumCache(
            courseId,
            createdSectionsList,
            createdLessonsMap,
          );
          const lessonId = createdLesson.maBaiHoc;

          // Bước 4: Nếu bài học có file video đã chọn, lưu bản dự phòng IndexedDB, upload R2 và kích hoạt process HLS bằng lessonId
          if (lec.type === "video" && lec.videoFile) {
            void saveMedia(`media:vod-fallback:${lessonId}`, lec.videoFile).catch(
              () => {},
            );
            patchLectureState(sec.id, lec.id, {
              vodError: "",
              uploadProgress: 0,
              videoStatus: "UPLOADING",
            });
            setSaveUploadPercent(0);
            setSaveStatusText(
              `Đang tải lên video bài ${lecNumber} (${lecTitle})...`,
            );

            try {
              await uploadAndProcessLessonVideo({
                lessonId,
                file: lec.videoFile,
                durationSeconds: durationSec || undefined,
                onStatusChange: (status) => {
                  patchLectureState(sec.id, lec.id, { videoStatus: status });
                  if (status === "PROCESSING") {
                    setSaveUploadPercent(100);
                    setSaveStatusText(
                      `Đang kích hoạt xử lý HLS cho video bài ${lecNumber} (${lecTitle})...`,
                    );
                  }
                },
                onProgress: (percent) => {
                  patchLectureState(sec.id, lec.id, { uploadProgress: percent });
                  setSaveUploadPercent(percent);
                  setSaveStatusText(
                    `Đang tải lên video bài ${lecNumber} (${lecTitle}) - ${percent}%...`,
                  );
                },
              });
              patchLectureState(sec.id, lec.id, {
                videoStatus: "PROCESSING",
                uploadProgress: 100,
                videoUrl: `/vod/lessons/${lessonId}/hls/master.m3u8`,
              });
            } catch (uploadErr) {
              patchLectureState(sec.id, lec.id, {
                videoStatus: "FAILED",
                vodError: getFriendlyApiErrorMessage(
                  uploadErr,
                  `Upload video bài ${lecNumber} thất bại.`,
                ),
              });
              throw uploadErr;
            } finally {
              setSaveUploadPercent(null);
            }
          }
        }
      }

      setSaveStatusText("Hoàn tất tạo khóa học! Đang chuyển trang...");
      window.dispatchEvent(new Event(INSTRUCTOR_COURSES_EVENT));
      setIsSaving(false);
      router.push(`/instructor/courses/${courseId}/edit`);
      return;
    } catch (err) {
      setSaveError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể tạo khóa học trên máy chủ. Vui lòng kiểm tra lại dữ liệu.",
        ),
      );
      setSaveStatusText("");
      setSaveUploadPercent(null);
      setIsSaving(false);
      return;
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack direction="row" spacing={2} sx={{ mb: 3, alignItems: "center" }}>
        <Button
          component={Link}
          href="/instructor/courses"
          startIcon={<ArrowBackIcon />}
          variant="outlined"
        >
          Quay lại
        </Button>
        <Typography variant="h4" sx={{ fontWeight: "bold" }}>
          Tạo Khóa học Mới
        </Typography>
      </Stack>

      {saveError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {saveError}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit}>
        <Stack spacing={4}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: "bold" }} gutterBottom>
              1. Thông tin tổng quan & Học phí
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Stack spacing={2.5}>
              <TextField
                label="Tiêu đề khóa học *"
                placeholder="Ví dụ: AWS Cloud for beginner (Vietnamese)"
                required
                fullWidth
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
              />

              <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                <FormControl fullWidth>
                  <InputLabel>Danh mục *</InputLabel>
                  <Select
                    label="Danh mục *"
                    value={formData.maDanhMuc}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      const matched = backendCategories.find(
                        (cat) => cat.maDanhMuc === nextId,
                      );
                      setFormData({
                        ...formData,
                        maDanhMuc: nextId,
                        category: matched?.tenDanhMuc ?? formData.category,
                      });
                    }}
                  >
                    {(backendCategories.length > 0
                      ? backendCategories.map((cat) => ({
                          id: cat.maDanhMuc,
                          name: cat.tenDanhMuc,
                        }))
                      : categories.map((cat, idx) => ({
                          id: idx + 1,
                          name: cat,
                        }))
                    ).map((cat) => (
                      <MenuItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <TextField
                  label="Đường dẫn (Slug)"
                  fullWidth
                  placeholder="vi-du-lap-trinh-nestjs"
                  value={formData.slug}
                  onChange={(e) =>
                    setFormData({ ...formData, slug: e.target.value })
                  }
                />

                <FormControl fullWidth>
                  <InputLabel>Trình độ</InputLabel>
                  <Select
                    label="Trình độ"
                    value={formData.level}
                    onChange={(e) =>
                      setFormData({ ...formData, level: e.target.value })
                    }
                  >
                    <MenuItem value="Co ban">Cơ bản</MenuItem>
                    <MenuItem value="Trung cap">Trung cấp</MenuItem>
                    <MenuItem value="Nang cao">Nâng cao</MenuItem>
                    <MenuItem value="Mọi trình độ">Mọi trình độ</MenuItem>
                  </Select>
                </FormControl>
              </Stack>

              <TextField
                label="URL ảnh bìa (tùy chọn)"
                fullWidth
                placeholder="https://example.com/course.jpg"
                value={formData.coverImageUrl}
                onChange={(e) =>
                  setFormData({ ...formData, coverImageUrl: e.target.value })
                }
              />

              <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                <TextField
                  label="Giá bán ưu đãi (VNĐ) *"
                  type="number"
                  required
                  fullWidth
                  placeholder="249000"
                  value={formData.price}
                  onChange={(e) =>
                    setFormData({ ...formData, price: e.target.value })
                  }
                />
                <TextField
                  label="Giá gốc (VNĐ)"
                  type="number"
                  fullWidth
                  placeholder="1829000"
                  value={formData.originalPrice}
                  onChange={(e) =>
                    setFormData({ ...formData, originalPrice: e.target.value })
                  }
                />
              </Stack>

              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: "bold", mb: 1 }}
                >
                  Ảnh bìa khóa học
                </Typography>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={2}
                  sx={{ alignItems: { sm: "center" } }}
                >
                  <Button
                    component="label"
                    variant="outlined"
                    startIcon={<CloudUploadIcon />}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Chọn ảnh bìa
                    <input
                      type="file"
                      hidden
                      accept="image/*"
                      onChange={handleThumbnailSelect}
                    />
                  </Button>
                  {thumbnailFile && (
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Typography variant="body2" color="text.secondary">
                        {thumbnailFile.name}
                      </Typography>
                      <Button
                        size="small"
                        color="error"
                        onClick={handleRemoveThumbnail}
                        sx={{ textTransform: "none" }}
                      >
                        Xóa ảnh
                      </Button>
                    </Stack>
                  )}
                </Stack>
                {thumbnailPreviewUrl && (
                  <Box
                    component="img"
                    src={thumbnailPreviewUrl}
                    alt="Xem trước ảnh bìa khóa học"
                    sx={{
                      mt: 2,
                      width: "100%",
                      maxWidth: 360,
                      aspectRatio: "16 / 9",
                      objectFit: "cover",
                      borderRadius: 1,
                      border: "1px solid #d1d7dc",
                    }}
                  />
                )}
              </Box>
            </Stack>
          </Paper>

          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: "bold" }} gutterBottom>
              2. Mục tiêu, Yêu cầu & Đối tượng học viên
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Stack spacing={3}>
              <Box>
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: "bold" }}
                  gutterBottom
                >
                  Nội dung bài học (Học viên sẽ học được gì?)
                </Typography>
                <Stack spacing={1.5}>
                  {learningOutcomes.map((item, idx) => (
                    <Stack key={idx} direction="row" spacing={1}>
                      <TextField
                        fullWidth
                        size="small"
                        placeholder="Ví dụ: Nắm vững các khái niệm về Cloud Computing & AWS"
                        value={item}
                        onChange={(e) =>
                          handleListChange(
                            learningOutcomes,
                            setLearningOutcomes,
                            idx,
                            e.target.value
                          )
                        }
                      />
                      <IconButton
                        color="error"
                        onClick={() =>
                          handleRemoveListItem(
                            learningOutcomes,
                            setLearningOutcomes,
                            idx
                          )
                        }
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Stack>
                  ))}
                  <Button
                    startIcon={<AddIcon />}
                    onClick={() =>
                      handleAddListItem(learningOutcomes, setLearningOutcomes)
                    }
                    sx={{ alignSelf: "flex-start" }}
                  >
                    Thêm nội dung học được
                  </Button>
                </Stack>
              </Box>

              <Box>
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: "bold" }}
                  gutterBottom
                >
                  Yêu cầu đầu vào
                </Typography>
                <Stack spacing={1.5}>
                  {requirements.map((item, idx) => (
                    <Stack key={idx} direction="row" spacing={1}>
                      <TextField
                        fullWidth
                        size="small"
                        placeholder="Ví dụ: Có kiến thức cơ bản về IT & lập trình nói chung"
                        value={item}
                        onChange={(e) =>
                          handleListChange(
                            requirements,
                            setRequirements,
                            idx,
                            e.target.value
                          )
                        }
                      />
                      <IconButton
                        color="error"
                        onClick={() =>
                          handleRemoveListItem(
                            requirements,
                            setRequirements,
                            idx
                          )
                        }
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Stack>
                  ))}
                  <Button
                    startIcon={<AddIcon />}
                    onClick={() =>
                      handleAddListItem(requirements, setRequirements)
                    }
                    sx={{ alignSelf: "flex-start" }}
                  >
                    Thêm yêu cầu
                  </Button>
                </Stack>
              </Box>

              <Box>
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: "bold" }}
                  gutterBottom
                >
                  Đối tượng của khóa học này
                </Typography>
                <Stack spacing={1.5}>
                  {targetAudiences.map((item, idx) => (
                    <Stack key={idx} direction="row" spacing={1}>
                      <TextField
                        fullWidth
                        size="small"
                        placeholder="Ví dụ: Sinh viên, Lập trình viên muốn tìm hiểu về Cloud"
                        value={item}
                        onChange={(e) =>
                          handleListChange(
                            targetAudiences,
                            setTargetAudiences,
                            idx,
                            e.target.value
                          )
                        }
                      />
                      <IconButton
                        color="error"
                        onClick={() =>
                          handleRemoveListItem(
                            targetAudiences,
                            setTargetAudiences,
                            idx
                          )
                        }
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Stack>
                  ))}
                  <Button
                    startIcon={<AddIcon />}
                    onClick={() =>
                      handleAddListItem(targetAudiences, setTargetAudiences)
                    }
                    sx={{ alignSelf: "flex-start" }}
                  >
                    Thêm đối tượng học viên
                  </Button>
                </Stack>
              </Box>
            </Stack>
          </Paper>

          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: "bold" }} gutterBottom>
              3. Mô tả chi tiết khóa học
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <TextField
              label="Mô tả chi tiết khóa học *"
              multiline
              rows={6}
              required
              fullWidth
              placeholder="Giới thiệu chi tiết về khóa học, kinh nghiệm giảng viên, cách thức hỗ trợ học viên..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
            />
          </Paper>

          <Paper sx={{ p: 3 }}>
            <Stack
              direction="row"
              sx={{
                mb: 2,
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                4. Nội dung khóa học (Chương & Bài giảng)
              </Typography>
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={handleAddSection}
              >
                Thêm phần (Chương)
              </Button>
            </Stack>
            <Divider sx={{ mb: 3 }} />

            <Stack spacing={3}>
              {sections.map((section, sIdx) => (
                <Paper
                  key={section.id}
                  variant="outlined"
                  sx={{ p: 2.5, bgcolor: "grey.50" }}
                >
                  <Stack
                    direction="row"
                    spacing={1.5}
                    sx={{ mb: 2, alignItems: "center" }}
                  >
                    <Typography sx={{ fontWeight: "bold" }}>
                      Phần {sIdx + 1}:
                    </Typography>
                    <TextField
                      size="small"
                      fullWidth
                      placeholder="Nhập tiêu đề phần học..."
                      value={section.title}
                      onChange={(e) =>
                        handleSectionTitleChange(section.id, e.target.value)
                      }
                      sx={{ bgcolor: "white" }}
                    />
                    <IconButton
                      color="error"
                      onClick={() => handleRemoveSection(section.id)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Stack>

                  <Stack spacing={1.5} sx={{ pl: { xs: 0, md: 3 } }}>
                    {section.lectures.map((lecture, lIdx) => (
                      <Paper key={lecture.id} sx={{ p: 2 }}>
                        <Stack
                          direction={{ xs: "column", md: "row" }}
                          spacing={1.5}
                          sx={{ alignItems: { md: "center" } }}
                        >
                          <VideoIcon color="action" />
                          <TextField
                            size="small"
                            label={`Bài ${lIdx + 1}`}
                            placeholder="Tên bài giảng..."
                            fullWidth
                            value={lecture.title}
                            onChange={(e) =>
                              handleLectureChange(
                                section.id,
                                lecture.id,
                                "title",
                                e.target.value
                              )
                            }
                          />
                          <Select
                            size="small"
                            value={lecture.type}
                            onChange={(e) =>
                              handleLectureChange(
                                section.id,
                                lecture.id,
                                "type",
                                e.target.value as "video" | "article"
                              )
                            }
                            sx={{ minWidth: 120 }}
                          >
                            <MenuItem value="video">Video</MenuItem>
                            <MenuItem value="article">Văn bản (Bài viết)</MenuItem>
                          </Select>
                          <TextField
                            size="small"
                            label="Thời lượng"
                            placeholder="03:04"
                            value={lecture.duration}
                            onChange={(e) =>
                              handleLectureChange(
                                section.id,
                                lecture.id,
                                "duration",
                                e.target.value
                              )
                            }
                            sx={{
                              minWidth: 115,
                              "& .MuiInputBase-input": {
                                textAlign: "center",
                                fontVariantNumeric: "tabular-nums",
                                fontWeight: 500,
                              },
                            }}
                          />

                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={lecture.isPreview}
                                onChange={(e) =>
                                  handleLectureChange(
                                    section.id,
                                    lecture.id,
                                    "isPreview",
                                    e.target.checked
                                  )
                                }
                              />
                            }
                            label="Xem trước"
                            sx={{ whiteSpace: "nowrap" }}
                          />

                          {lecture.type === "video" && (
                            <Stack spacing={0.75} sx={{ minWidth: { md: 220 } }}>
                              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                <Button
                                  component="label"
                                  variant="outlined"
                                  size="small"
                                  disabled={isSaving}
                                  startIcon={<VideoIcon />}
                                  sx={{ whiteSpace: "nowrap" }}
                                >
                                  {lecture.videoFileName
                                    ? "Đổi video"
                                    : "Chọn video"}
                                  <input
                                    type="file"
                                    accept="video/mp4,video/*"
                                    hidden
                                    onChange={(e) => {
                                      handleVideoFileChange(
                                        section.id,
                                        lecture.id,
                                        e.target.files?.[0]
                                      );
                                      e.target.value = "";
                                    }}
                                  />
                                </Button>
                              </Stack>

                              {lecture.videoFileName && (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  noWrap
                                  title={lecture.videoFileName}
                                  sx={{ maxWidth: 220 }}
                                >
                                  Đã chọn: {lecture.videoFileName}
                                </Typography>
                              )}

                              {lecture.videoStatus === "UPLOADING" && (
                                <LinearProgress
                                  variant="determinate"
                                  value={lecture.uploadProgress ?? 0}
                                />
                              )}

                              {lecture.videoStatus && (
                                <Chip
                                  size="small"
                                  label={`VOD: ${lecture.videoStatus}`}
                                  color={
                                    lecture.videoStatus === "READY"
                                      ? "success"
                                      : lecture.videoStatus === "FAILED"
                                        ? "error"
                                        : "info"
                                  }
                                  sx={{ alignSelf: "flex-start" }}
                                />
                              )}

                              {lecture.vodError && (
                                <Typography variant="caption" color="error">
                                  {lecture.vodError}
                                </Typography>
                              )}
                            </Stack>
                          )}

                          <IconButton
                            color="error"
                            onClick={() =>
                              handleRemoveLecture(section.id, lecture.id)
                            }
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Stack>

                        <TextField
                          size="small"
                          multiline
                          minRows={lecture.type === "article" ? 4 : 2}
                          fullWidth
                          sx={{ mt: 1.5 }}
                          label={
                            lecture.type === "article"
                              ? "Nội dung văn bản bài giảng *"
                              : "Nội dung văn bản / ghi chú bài giảng (tùy chọn)"
                          }
                          placeholder={
                            lecture.type === "article"
                              ? "Nhập nội dung văn bản chi tiết cho bài giảng này..."
                              : "Nhập mô tả, tóm tắt hoặc văn bản đính kèm cho video..."
                          }
                          value={lecture.textContent ?? ""}
                          onChange={(e) =>
                            handleLectureChange(
                              section.id,
                              lecture.id,
                              "textContent",
                              e.target.value,
                            )
                          }
                        />
                      </Paper>
                    ))}

                    <Button
                      startIcon={<AddIcon />}
                      onClick={() => handleAddLecture(section.id)}
                      sx={{ alignSelf: "flex-start" }}
                    >
                      Thêm bài giảng
                    </Button>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          </Paper>

          {isSaving && saveStatusText && (
            <Paper
              variant="outlined"
              sx={{ p: 2, borderColor: "#5624d0", bgcolor: "#f7f5ff" }}
            >
              <Stack spacing={1}>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 700, color: "#401b9c" }}
                >
                  {saveStatusText}
                </Typography>
                {saveUploadPercent !== null ? (
                  <LinearProgress
                    variant="determinate"
                    value={saveUploadPercent}
                  />
                ) : (
                  <LinearProgress />
                )}
              </Stack>
            </Paper>
          )}

          <Box
            sx={{
              display: "flex",
              flexDirection: "row",
              gap: 2,
              justifyContent: "flex-end",
            }}
          >
            <Button
              component={Link}
              href="/instructor/courses"
              variant="outlined"
              disabled={isSaving}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={<SaveIcon />}
              disabled={isSaving}
            >
              {isSaving ? saveStatusText || "Đang lưu..." : "Lưu & Tạo khóa học"}
            </Button>
          </Box>

        </Stack>
      </Box>
    </Container>
  );
}
