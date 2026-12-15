"use client";

import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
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
  Delete as DeleteIcon,
  Save as SaveIcon,
  VideoLibrary as VideoIcon,
} from "@mui/icons-material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { submitInstructorCourse } from "../../../../lib/admin-store";
import { saveMedia } from "../../../../lib/media-store";
import { useAuthSession } from "../../../../lib/use-auth-session";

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
    subtitle: "",
    category: "Phát triển/Lập trình",
    language: "Tiếng Việt",
    level: "Mọi trình độ",
    price: "",
    originalPrice: "",
    description: "",
    hasCertificate: true,
    downloadableResources: 0,
    practiceTests: 0,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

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

  const handleVideoFileChange = (
    sectionId: string,
    lectureId: string,
    file?: File
  ) => {
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    const tempVideo = document.createElement("video");
    tempVideo.preload = "metadata";
    tempVideo.src = objectUrl;

    tempVideo.onloadedmetadata = () => {
      const totalSeconds = Math.floor(tempVideo.duration || 0);
      const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
      const secs = String(totalSeconds % 60).padStart(2, "0");
      const formattedDuration =
        totalSeconds > 0 ? `${mins}:${secs}` : "00:00";

      setSections((prev) =>
        prev.map((s) =>
          s.id === sectionId
            ? {
                ...s,
                lectures: s.lectures.map((l) =>
                  l.id === lectureId
                    ? {
                        ...l,
                        videoFileName: file.name,
                        videoPreviewUrl: objectUrl,
                        videoUrl: objectUrl,
                        videoFile: file,
                        duration: formattedDuration,
                        title: l.title.trim()
                          ? l.title
                          : file.name.replace(/\.[^/.]+$/, ""),
                      }
                    : l
                ),
              }
            : s
        )
      );
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError("");
    setIsSaving(true);

    try {
      const courseId = String(Date.now());

      const savedSections = await Promise.all(
        sections.map(async (section) => ({
          ...section,
          lectures: await Promise.all(
            section.lectures.map(async (lecture) => {
              let videoUrl = lecture.videoUrl;
              if (lecture.videoFile) {
                videoUrl = `media:lecture:${courseId}:${lecture.id}`;
                await saveMedia(videoUrl, lecture.videoFile);
              }
              return {
                ...lecture,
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

      const totalLectures = savedSections.reduce(
        (sum, sec) => sum + sec.lectures.length,
        0,
      );
      const numericId = Number(courseId) || Date.now();
      const promoPrice = Number(formData.price) || 0;
      const originalPrice =
        Number(formData.originalPrice) || promoPrice || 0;

      let profileName = "";
      try {
        const rawProf = localStorage.getItem("instructor_profile");
        if (rawProf) {
          const parsedProf = JSON.parse(rawProf);
          if (parsedProf && typeof parsedProf.fullName === "string") {
            profileName = parsedProf.fullName;
          }
        }
      } catch {
        profileName = "";
      }

      const instructorName =
        auth.user?.name || profileName || "Giảng viên Udemy";
      const instructorEmail =
        auth.user?.email || "instructor@udemy-demo.vn";

      submitInstructorCourse({
        id: numericId,
        tenKhoaHoc: formData.title.trim(),
        giangVien: instructorName,
        emailGiangVien: instructorEmail,
        danhMuc: formData.category,
        trinhDo:
          formData.level === "Cơ bản"
            ? "CoBan"
            : formData.level === "Nâng cao"
              ? "NangCao"
              : "TrungCap",
        giaGoc: originalPrice,
        giaKhuyenMai: promoPrice > 0 && promoPrice < originalPrice ? promoPrice : null,
        moTaNgan: formData.subtitle.trim() || formData.description.trim(),
        soBaiHoc: totalLectures,
      });

      const newCourse = {
        id: courseId,
        title: formData.title.trim(),
        subtitle: formData.subtitle.trim(),
        category: formData.category,
        language: formData.language,
        level: formData.level,
        price: promoPrice,
        originalPrice,
        description: formData.description,
        hasCertificate: formData.hasCertificate,
        downloadableResources: Number(formData.downloadableResources) || 0,
        practiceTests: Number(formData.practiceTests) || 0,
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

              <TextField
                label="Tiêu đề phụ (Mô tả ngắn dưới tiêu đề) *"
                placeholder="Ví dụ: AWS Cloud cho người mới bắt đầu (Tiếng Việt)"
                required
                fullWidth
                value={formData.subtitle}
                onChange={(e) =>
                  setFormData({ ...formData, subtitle: e.target.value })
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
              3. Tài nguyên đi kèm & Mô tả chi tiết
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Stack spacing={2.5}>
              <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                <TextField
                  label="Số tài nguyên có thể tải xuống"
                  type="number"
                  fullWidth
                  value={formData.downloadableResources}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      downloadableResources: Number(e.target.value),
                    })
                  }
                />
                <TextField
                  label="Số bài kiểm tra thực hành"
                  type="number"
                  fullWidth
                  value={formData.practiceTests}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      practiceTests: Number(e.target.value),
                    })
                  }
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={formData.hasCertificate}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          hasCertificate: e.target.checked,
                        })
                      }
                    />
                  }
                  label="Cấp giấy chứng nhận hoàn thành"
                />
              </Stack>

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
            </Stack>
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
                            <Stack spacing={1} sx={{ minWidth: { md: 220 } }}>
                              <Button
                                component="label"
                                variant="outlined"
                                size="small"
                                startIcon={<VideoIcon />}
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

                              {lecture.videoFileName && (
                                <Typography variant="caption" noWrap>
                                  {lecture.videoFileName}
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
