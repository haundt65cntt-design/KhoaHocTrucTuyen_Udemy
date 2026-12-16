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
import { saveMedia } from "../../../../lib/media-store";
import { useAuthSession } from "../../../../lib/use-auth-session";
import { INSTRUCTOR_COURSES_EVENT } from "../../../../lib/use-catalog-courses";
import {
  getLessonPlayback,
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

export default function CreateCoursePage() {
  const router = useRouter();
  const auth = useAuthSession();

  const [formData, setFormData] = useState({
    title: "",
    category: "Phát triển/Lập trình",
    language: "Tiếng Việt",
    level: "Mọi trình độ",
    price: "",
    originalPrice: "",
    description: "",
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState("");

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

  const pollVodStatus = (
    sectionId: string,
    lectureId: string,
    vodLessonId: string,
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
        // Keep current status if user lacks student enrollment or transient error occurs during polling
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
      setSaveError("Vui lòng đăng nhập bằng tài khoản giảng viên để tạo khóa học.");
      return;
    }
    setIsSaving(true);

    try {
      const courseId = String(Date.now());
      let thumbnailUrl = "";
      if (thumbnailFile) {
        thumbnailUrl = `media:thumbnail:${courseId}`;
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
                videoUrl = `media:lecture:${courseId}:${lecture.id}`;
                await saveMedia(videoUrl, lecture.videoFile);
              }
              return {
                ...lecture,
                vodLessonId: trimmedVodId || undefined,
                videoStatus,
                uploadProgress: undefined,
                vodError: undefined,
                videoUrl,
                videoPreviewUrl: lecture.videoFile
                  ? undefined
                  : lecture.videoPreviewUrl,
                videoFile: undefined,
              };
            })
          ),
        }))
      );

      const newCourse = {
        id: courseId,
        ownerId: auth.user.id,
        ownerEmail: auth.user.email,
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
        learningOutcomes: learningOutcomes.filter((item) => item.trim() !== ""),
        requirements: requirements.filter((item) => item.trim() !== ""),
        targetAudiences: targetAudiences.filter((item) => item.trim() !== ""),
        sections: savedSections,
        status: "published",
        studentsCount: 0,
      };

      const raw = localStorage.getItem("instructor_created_courses");
      const existing = raw ? JSON.parse(raw) : [];
      const updatedList = Array.isArray(existing)
        ? [newCourse, ...existing]
        : [newCourse];
      localStorage.setItem(
        "instructor_created_courses",
        JSON.stringify(updatedList)
      );
      window.dispatchEvent(new Event(INSTRUCTOR_COURSES_EVENT));
    } catch (err) {
      console.error("Không lưu được khóa học vào localStorage:", err);
      setSaveError(
        err instanceof Error
          ? err.message
          : "Không thể lưu khóa học. Vui lòng thử lại."
      );
      setIsSaving(false);
      return;
    }

    setIsSaving(false);
    router.push("/instructor/courses");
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
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value })
                    }
                  >
                    {categories.map((cat) => (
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
                    <MenuItem value="Tiếng Việt">Tiếng Việt</MenuItem>
                    <MenuItem value="Tiếng Anh">Tiếng Anh</MenuItem>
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
                    <MenuItem value="Mọi trình độ">Mọi trình độ</MenuItem>
                    <MenuItem value="Người mới bắt đầu">
                      Người mới bắt đầu
                    </MenuItem>
                    <MenuItem value="Trung cấp">Trung cấp</MenuItem>
                    <MenuItem value="Nâng cao">Nâng cao</MenuItem>
                  </Select>
                </FormControl>
              </Stack>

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
                                  {lecture.videoFileName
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

                              {lecture.videoFile && lecture.vodLessonId?.trim() && (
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
              {isSaving ? "Đang lưu..." : "Lưu & Xuất bản khóa học"}
            </Button>
          </Box>

        </Stack>
      </Box>
    </Container>
  );
}
