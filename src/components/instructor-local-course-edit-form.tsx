"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  PlayArrow as PlayIcon,
  Save as SaveIcon,
  VideoLibrary as VideoIcon,
  Visibility as VisibilityIcon,
} from "@mui/icons-material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getMediaBlob, saveMedia } from "../lib/media-store";
import { useAuthSession } from "../lib/use-auth-session";
import {
  INSTRUCTOR_COURSES_EVENT,
  INSTRUCTOR_COURSES_KEY,
  type StoredInstructorCourse,
} from "../lib/use-catalog-courses";
import {
  getLessonPlayback,
  uploadAndProcessLessonVideo,
  type VideoStatus,
} from "../services/vod-api";

const CATEGORIES = [
  "Lập trình",
  "Phát triển/Lập trình",
  "Kinh doanh",
  "Tài chính & Kế toán",
  "CNTT & Phần mềm",
  "Năng suất văn phòng",
  "Phát triển cá nhân",
  "Phát triển bản thân",
  "Thiết kế",
  "Marketing",
  "Phong cách sống",
  "Nhiếp ảnh & Video",
  "Sức khỏe & Thể dục",
  "Âm nhạc",
  "Giảng dạy & Học thuật",
];

const LANGUAGES = ["Tiếng Việt", "Tiếng Anh"];
const LEVELS = [
  "Mọi trình độ",
  "Người mới bắt đầu",
  "Trung cấp",
  "Nâng cao",
];

interface LectureItem {
  id: string;
  vodLessonId?: string;
  videoStatus?: VideoStatus;
  uploadProgress?: number;
  vodError?: string;
  title: string;
  duration: string;
  type: "video" | "article";
  isPreview: boolean;
  videoUrl: string;
  videoFileName?: string;
  videoPreviewUrl?: string;
  videoFile?: File;
}

interface SectionItem {
  id: string;
  title: string;
  lectures: LectureItem[];
}

function buildInitialSections(course: StoredInstructorCourse): SectionItem[] {
  if (!Array.isArray(course.sections) || course.sections.length === 0) {
    return [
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
            videoFileName: "",
            videoPreviewUrl: "",
          },
        ],
      },
    ];
  }

  return course.sections.map((section, sIdx) => {
    const rawLectures = Array.isArray(section.lectures) ? section.lectures : [];
    const lectures: LectureItem[] =
      rawLectures.length > 0
        ? rawLectures.map((lecture, lIdx) => {
            const rawUrl =
              typeof lecture.videoUrl === "string" ? lecture.videoUrl : "";
            const fallbackName = rawUrl.startsWith("media:")
              ? "Video đã lưu trên trình duyệt"
              : rawUrl;
            return {
              id: lecture.id || `lec-${sIdx + 1}-${lIdx + 1}`,
              vodLessonId:
                lecture.vodLessonId !== undefined
                  ? String(lecture.vodLessonId)
                  : "",
              videoStatus: lecture.videoStatus,
              title: lecture.title ?? "",
              duration: lecture.duration ?? "05:00",
              type: lecture.type === "article" ? "article" : "video",
              isPreview: Boolean(lecture.isPreview),
              videoUrl: rawUrl,
              videoFileName: lecture.videoFileName || fallbackName,
              videoPreviewUrl: "",
            };
          })
        : [
            {
              id: `lec-${sIdx + 1}-1`,
              title: "",
              duration: "05:00",
              type: "video",
              isPreview: false,
              videoUrl: "",
              videoFileName: "",
              videoPreviewUrl: "",
            },
          ];

    return {
      id: section.id || `sec-${sIdx + 1}`,
      title: section.title ?? "",
      lectures,
    };
  });
}

function parseDurationToSeconds(value: string) {
  const parts = value.split(":").map((part) => Number(part.trim()));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

export default function InstructorLocalCourseEditForm({
  initialCourse,
}: {
  initialCourse: StoredInstructorCourse;
}) {
  const router = useRouter();
  const auth = useAuthSession();

  const [formData, setFormData] = useState(() => ({
    title: initialCourse.title ?? "",
    category: initialCourse.category || "Lập trình",
    language: initialCourse.language || "Tiếng Việt",
    level: initialCourse.level || "Mọi trình độ",
    price:
      initialCourse.price !== undefined ? String(initialCourse.price) : "",
    originalPrice:
      initialCourse.originalPrice !== undefined
        ? String(initialCourse.originalPrice)
        : "",
    description:
      initialCourse.description ?? initialCourse.subtitle ?? "",
  }));

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [existingThumbnailUrl, setExistingThumbnailUrl] = useState(() =>
    typeof initialCourse.thumbnailUrl === "string"
      ? initialCourse.thumbnailUrl
      : ""
  );
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState(() => {
    const raw =
      typeof initialCourse.thumbnailUrl === "string"
        ? initialCourse.thumbnailUrl
        : "";
    return raw && !raw.startsWith("media:") && !raw.startsWith("blob:")
      ? raw
      : "";
  });

  const [learningOutcomes, setLearningOutcomes] = useState<string[]>(() =>
    initialCourse.learningOutcomes && initialCourse.learningOutcomes.length > 0
      ? initialCourse.learningOutcomes
      : [""]
  );
  const [requirements, setRequirements] = useState<string[]>(() =>
    initialCourse.requirements && initialCourse.requirements.length > 0
      ? initialCourse.requirements
      : [""]
  );
  const [targetAudiences, setTargetAudiences] = useState<string[]>(() =>
    initialCourse.targetAudiences && initialCourse.targetAudiences.length > 0
      ? initialCourse.targetAudiences
      : [""]
  );

  const [sections, setSections] = useState<SectionItem[]>(() =>
    buildInitialSections(initialCourse)
  );

  const lecturePreviewUrlsRef = useRef<string[]>([]);
  const pollTimersRef = useRef<number[]>([]);

  const categoryOptions = useMemo(
    () =>
      CATEGORIES.includes(formData.category)
        ? CATEGORIES
        : [formData.category, ...CATEGORIES],
    [formData.category]
  );
  const languageOptions = useMemo(
    () =>
      LANGUAGES.includes(formData.language)
        ? LANGUAGES
        : [formData.language, ...LANGUAGES],
    [formData.language]
  );
  const levelOptions = useMemo(
    () =>
      LEVELS.includes(formData.level) ? LEVELS : [formData.level, ...LEVELS],
    [formData.level]
  );

  useEffect(() => {
    return () => {
      if (thumbnailPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(thumbnailPreviewUrl);
      }
    };
  }, [thumbnailPreviewUrl]);

  useEffect(() => {
    const timers = pollTimersRef.current;
    const previewUrls = lecturePreviewUrlsRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    const rawThumb =
      typeof initialCourse.thumbnailUrl === "string"
        ? initialCourse.thumbnailUrl
        : "";
    if (!rawThumb.startsWith("media:")) {
      return;
    }

    let disposed = false;
    getMediaBlob(rawThumb)
      .then((blob) => {
        if (!blob) return;
        const objectUrl = URL.createObjectURL(blob);
        if (disposed) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setThumbnailPreviewUrl(objectUrl);
      })
      .catch(() => {});

    return () => {
      disposed = true;
    };
  }, [initialCourse.thumbnailUrl]);

  useEffect(() => {
    if (!initialCourse.sections?.length) {
      return;
    }

    const mediaRefs: Array<{ lectureId: string; mediaKey: string }> = [];
    initialCourse.sections.forEach((section, sIdx) => {
      const lectures = Array.isArray(section.lectures) ? section.lectures : [];
      lectures.forEach((lecture, lIdx) => {
        const videoUrl =
          typeof lecture.videoUrl === "string" ? lecture.videoUrl : "";
        if (videoUrl.startsWith("media:")) {
          mediaRefs.push({
            lectureId: lecture.id || `lec-${sIdx + 1}-${lIdx + 1}`,
            mediaKey: videoUrl,
          });
        }
      });
    });

    if (mediaRefs.length === 0) {
      return;
    }

    let disposed = false;
    Promise.all(
      mediaRefs.map(async ({ lectureId, mediaKey }) => {
        const blob = await getMediaBlob(mediaKey);
        if (!blob) return null;
        return { lectureId, mediaKey, url: URL.createObjectURL(blob) };
      })
    )
      .then((results) => {
        const valid = results.filter(
          (item): item is { lectureId: string; mediaKey: string; url: string } =>
            item !== null
        );
        if (disposed) {
          valid.forEach((item) => URL.revokeObjectURL(item.url));
          return;
        }
        if (valid.length === 0) return;

        valid.forEach((item) => lecturePreviewUrlsRef.current.push(item.url));
        const urlByLectureId = new Map(
          valid.map((item) => [item.lectureId, item])
        );

        setSections((prev) =>
          prev.map((section) => ({
            ...section,
            lectures: section.lectures.map((lecture) => {
              const resolved = urlByLectureId.get(lecture.id);
              if (
                !resolved ||
                lecture.videoFile ||
                lecture.videoUrl !== resolved.mediaKey ||
                lecture.videoPreviewUrl
              ) {
                return lecture;
              }
              return {
                ...lecture,
                videoPreviewUrl: resolved.url,
              };
            }),
          }))
        );
      })
      .catch(() => {});

    return () => {
      disposed = true;
    };
  }, [initialCourse]);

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
    setThumbnailFile(file);
    setThumbnailPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveThumbnail = () => {
    setThumbnailFile(null);
    setExistingThumbnailUrl("");
    setThumbnailPreviewUrl("");
  };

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

  const pollVodStatus = (
    sectionId: string,
    lectureId: string,
    vodLessonId: string
  ) => {
    const timerId = window.setTimeout(async () => {
      try {
        const playback = await getLessonPlayback(vodLessonId);
        setSections((prev) =>
          prev.map((s) =>
            s.id === sectionId
              ? {
                  ...s,
                  lectures: s.lectures.map((l) =>
                    l.id === lectureId
                      ? {
                          ...l,
                          videoStatus: playback.videoStatus,
                          videoUrl:
                            playback.videoStatus === "READY" &&
                            playback.manifestUrl
                              ? playback.manifestUrl
                              : l.videoUrl,
                        }
                      : l
                  ),
                }
              : s
          )
        );

        if (
          playback.videoStatus === "UPLOADING" ||
          playback.videoStatus === "PROCESSING"
        ) {
          pollVodStatus(sectionId, lectureId, vodLessonId);
        }
      } catch {
        // Bỏ qua lỗi tạm thời khi polling
      }
    }, 4000);
    pollTimersRef.current.push(timerId);
  };

  const handleVodUpload = async (sectionId: string, lectureId: string) => {
    const targetLecture = sections
      .find((s) => s.id === sectionId)
      ?.lectures.find((l) => l.id === lectureId);
    const vodLessonId = targetLecture?.vodLessonId?.trim();
    if (!targetLecture?.videoFile || !vodLessonId) {
      return;
    }

    const patchLecture = (patch: Partial<LectureItem>) => {
      setSections((prev) =>
        prev.map((s) =>
          s.id === sectionId
            ? {
                ...s,
                lectures: s.lectures.map((l) =>
                  l.id === lectureId ? { ...l, ...patch } : l
                ),
              }
            : s
        )
      );
    };

    patchLecture({
      vodError: "",
      uploadProgress: 0,
      videoStatus: "UPLOADING",
    });

    try {
      await uploadAndProcessLessonVideo({
        lessonId: vodLessonId,
        file: targetLecture.videoFile,
        durationSeconds: parseDurationToSeconds(targetLecture.duration),
        onStatusChange: (status) => patchLecture({ videoStatus: status }),
        onProgress: (percent) => patchLecture({ uploadProgress: percent }),
      });
      patchLecture({
        videoStatus: "PROCESSING",
        uploadProgress: 100,
        videoUrl: `/vod/lessons/${encodeURIComponent(vodLessonId)}/hls/master.m3u8`,
      });
      pollVodStatus(sectionId, lectureId, vodLessonId);
    } catch (err) {
      patchLecture({
        videoStatus: "FAILED",
        vodError:
          err instanceof Error
            ? err.message
            : "Không thể upload video lên R2/HLS.",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError("");

    if (!auth.user || auth.user.role !== "GiangVien") {
      setSaveError(
        "Vui lòng đăng nhập bằng tài khoản giảng viên để chỉnh sửa khóa học."
      );
      return;
    }

    if (
      typeof initialCourse.ownerId !== "number" ||
      initialCourse.ownerId !== auth.user.id
    ) {
      setSaveError(
        "Bạn không có quyền chỉnh sửa khóa học này. Chỉ giảng viên đã tạo ra khóa học mới có thể chỉnh sửa."
      );
      return;
    }

    setIsSaving(true);

    try {
      const targetCourseId = String(initialCourse.id);
      let thumbnailUrl = existingThumbnailUrl;
      if (thumbnailFile) {
        thumbnailUrl = `media:thumbnail:${targetCourseId}`;
        await saveMedia(thumbnailUrl, thumbnailFile);
      }

      const savedSections = await Promise.all(
        sections.map(async (section) => ({
          ...section,
          lectures: await Promise.all(
            section.lectures.map(async (lecture) => {
              let videoUrl = lecture.videoUrl;
              let videoStatus = lecture.videoStatus;
              const trimmedVodId = lecture.vodLessonId?.trim();

              if (lecture.videoFile && trimmedVodId) {
                if (videoStatus !== "READY" && videoStatus !== "PROCESSING") {
                  await uploadAndProcessLessonVideo({
                    lessonId: trimmedVodId,
                    file: lecture.videoFile,
                    durationSeconds: parseDurationToSeconds(lecture.duration),
                  });
                  videoStatus = "PROCESSING";
                }
                videoUrl =
                  videoUrl && !videoUrl.startsWith("media:")
                    ? videoUrl
                    : `/vod/lessons/${encodeURIComponent(trimmedVodId)}/hls/master.m3u8`;
              } else if (lecture.videoFile) {
                videoUrl = `media:lecture:${targetCourseId}:${lecture.id}`;
                await saveMedia(videoUrl, lecture.videoFile);
              }

              return {
                ...lecture,
                vodLessonId: trimmedVodId || undefined,
                videoStatus,
                uploadProgress: undefined,
                vodError: undefined,
                videoUrl,
                videoPreviewUrl: undefined,
                videoFile: undefined,
              };
            })
          ),
        }))
      );

      const raw = localStorage.getItem(INSTRUCTOR_COURSES_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      const existingList = Array.isArray(parsed) ? parsed : [];
      const targetIndex = existingList.findIndex(
        (item) =>
          Boolean(item) &&
          typeof item === "object" &&
          "id" in item &&
          String((item as StoredInstructorCourse).id) === targetCourseId
      );

      if (targetIndex === -1) {
        throw new Error("Không tìm thấy khóa học cần chỉnh sửa.");
      }

      const currentStored = existingList[targetIndex] as StoredInstructorCourse;
      if (
        typeof currentStored.ownerId !== "number" ||
        currentStored.ownerId !== auth.user.id
      ) {
        throw new Error(
          "Bạn không có quyền chỉnh sửa khóa học này. Chỉ giảng viên đã tạo ra khóa học mới có thể chỉnh sửa."
        );
      }

      const updatedCourse: StoredInstructorCourse = {
        ...currentStored,
        id: currentStored.id,
        ownerId: currentStored.ownerId,
        ownerEmail: currentStored.ownerEmail ?? auth.user.email,
        instructor: auth.user.name,
        thumbnailUrl,
        title: formData.title.trim(),
        category: formData.category,
        language: formData.language,
        level: formData.level,
        price: Number(formData.price) || 0,
        originalPrice:
          Number(formData.originalPrice) || Number(formData.price) || 0,
        description: formData.description,
        learningOutcomes: learningOutcomes.filter(
          (item) => item.trim() !== ""
        ),
        requirements: requirements.filter((item) => item.trim() !== ""),
        targetAudiences: targetAudiences.filter((item) => item.trim() !== ""),
        sections: savedSections,
        status: currentStored.status ?? "published",
        studentsCount: currentStored.studentsCount ?? 0,
      };

      const updatedList = existingList.map((item, idx) =>
        idx === targetIndex ? updatedCourse : item
      );
      localStorage.setItem(INSTRUCTOR_COURSES_KEY, JSON.stringify(updatedList));
      window.dispatchEvent(new Event(INSTRUCTOR_COURSES_EVENT));
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Không thể lưu thay đổi khóa học. Vui lòng thử lại."
      );
      setIsSaving(false);
      return;
    }

    setIsSaving(false);
    router.push("/instructor/courses");
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{
          mb: 3,
          alignItems: { sm: "center" },
          justifyContent: "space-between",
        }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <Button
            component={Link}
            href="/instructor/courses"
            startIcon={<ArrowBackIcon />}
            variant="outlined"
          >
            Quay lại
          </Button>
          <Typography variant="h4" sx={{ fontWeight: "bold" }}>
            Chỉnh sửa Khóa học
          </Typography>
        </Stack>

        <Stack direction="row" spacing={1}>
          <Button
            component={Link}
            href={`/learn/${initialCourse.id}`}
            startIcon={<PlayIcon />}
            variant="contained"
            sx={{
              textTransform: "none",
              fontWeight: 700,
              bgcolor: "#5624d0",
              "&:hover": { bgcolor: "#401b9c" },
            }}
          >
            Xem trước (Preview)
          </Button>
          <Button
            component={Link}
            href={`/courses/${initialCourse.id}`}
            startIcon={<VisibilityIcon />}
            variant="outlined"
            sx={{ textTransform: "none" }}
          >
            Xem trang khóa học
          </Button>
        </Stack>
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
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value })
                    }
                  >
                    {categoryOptions.map((cat) => (
                      <MenuItem key={cat} value={cat}>
                        {cat}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <InputLabel>Ngôn ngữ</InputLabel>
                  <Select
                    label="Ngôn ngữ"
                    value={formData.language}
                    onChange={(e) =>
                      setFormData({ ...formData, language: e.target.value })
                    }
                  >
                    {languageOptions.map((lang) => (
                      <MenuItem key={lang} value={lang}>
                        {lang}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <InputLabel>Trình độ</InputLabel>
                  <Select
                    label="Trình độ"
                    value={formData.level}
                    onChange={(e) =>
                      setFormData({ ...formData, level: e.target.value })
                    }
                  >
                    {levelOptions.map((lvl) => (
                      <MenuItem key={lvl} value={lvl}>
                        {lvl}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>

              <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                <TextField
                  label="Giá bán ưu đãi (VNĐ) *"
                  type="number"
                  required
                  fullWidth
                  value={formData.price}
                  onChange={(e) =>
                    setFormData({ ...formData, price: e.target.value })
                  }
                />
                <TextField
                  label="Giá gốc (VNĐ)"
                  type="number"
                  fullWidth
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
                    {thumbnailPreviewUrl ? "Đổi ảnh bìa" : "Chọn ảnh bìa"}
                    <input
                      type="file"
                      hidden
                      accept="image/*"
                      onChange={handleThumbnailSelect}
                    />
                  </Button>
                  {(thumbnailFile || existingThumbnailUrl) && (
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ alignItems: "center" }}
                    >
                      <Typography variant="body2" color="text.secondary">
                        {thumbnailFile ? thumbnailFile.name : "Ảnh bìa hiện tại"}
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
                            <MenuItem value="article">Bài viết</MenuItem>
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
                            <Stack spacing={1} sx={{ minWidth: { md: 250 } }}>
                              <Stack direction="row" spacing={1}>
                                <TextField
                                  size="small"
                                  label="Lesson ID (VOD)"
                                  placeholder="vd: 1"
                                  value={lecture.vodLessonId ?? ""}
                                  onChange={(e) =>
                                    handleLectureChange(
                                      section.id,
                                      lecture.id,
                                      "vodLessonId",
                                      e.target.value
                                    )
                                  }
                                  sx={{ width: 120 }}
                                />
                                <Button
                                  component="label"
                                  variant="outlined"
                                  size="small"
                                  startIcon={<VideoIcon />}
                                  sx={{ whiteSpace: "nowrap" }}
                                >
                                  {lecture.videoFileName || lecture.videoUrl
                                    ? "Đổi video"
                                    : "Chọn video"}
                                  <input
                                    type="file"
                                    accept="video/*"
                                    hidden
                                    onChange={(e) =>
                                      handleVideoFileChange(
                                        section.id,
                                        lecture.id,
                                        e.target.files?.[0]
                                      )
                                    }
                                  />
                                </Button>
                              </Stack>

                              {lecture.videoFileName && (
                                <Typography variant="caption" noWrap>
                                  {lecture.videoFileName}
                                </Typography>
                              )}

                              {lecture.videoPreviewUrl && !lecture.vodError && (
                                <Box
                                  component="video"
                                  src={lecture.videoPreviewUrl}
                                  controls
                                  preload="metadata"
                                  sx={{
                                    width: "100%",
                                    maxWidth: 260,
                                    maxHeight: 146,
                                    borderRadius: 1,
                                    bgcolor: "#000",
                                  }}
                                />
                              )}

                              {lecture.videoFile &&
                                lecture.vodLessonId?.trim() && (
                                  <Button
                                    variant="contained"
                                    size="small"
                                    startIcon={<CloudUploadIcon />}
                                    disabled={
                                      lecture.videoStatus === "UPLOADING" ||
                                      lecture.videoStatus === "PROCESSING"
                                    }
                                    onClick={() =>
                                      void handleVodUpload(section.id, lecture.id)
                                    }
                                    sx={{ textTransform: "none" }}
                                  >
                                    {lecture.videoStatus === "UPLOADING"
                                      ? `Đang tải R2 (${lecture.uploadProgress ?? 0}%)`
                                      : lecture.videoStatus === "PROCESSING"
                                        ? "Đang nén HLS..."
                                        : "Upload R2 & Nén HLS"}
                                  </Button>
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
              {isSaving ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </Box>
        </Stack>
      </Box>
    </Container>
  );
}
