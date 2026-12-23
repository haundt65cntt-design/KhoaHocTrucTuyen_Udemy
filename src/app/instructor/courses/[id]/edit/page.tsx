"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Add as AddIcon,
  ArrowBack as ArrowBackIcon,
  ArrowDownward as ArrowDownIcon,
  ArrowUpward as ArrowUpIcon,
  CloudDone as CloudDoneIcon,
  CloudUpload as CloudUploadIcon,
  Delete as DeleteIcon,
  PlayArrow as PlayIcon,
  Refresh as RefreshIcon,
  Save as SaveIcon,
  Send as SendIcon,
  Visibility as VisibilityIcon,
} from "@mui/icons-material";
import Link from "next/link";
import { useParams } from "next/navigation";
import HlsVideoPlayer from "../../../../../components/hls-video-player";
import InstructorLocalCourseEditForm from "../../../../../components/instructor-local-course-edit-form";
import { slugifyVietnamese } from "../../../../../lib/admin-store";
import { useAuthSession } from "../../../../../lib/use-auth-session";
import { useStoredInstructorCourses } from "../../../../../lib/use-catalog-courses";
import { getFriendlyApiErrorMessage } from "../../../../../services/api";
import {
  getCategories,
  type BackendCategory,
} from "../../../../../services/categories-api";
import {
  getCourseById,
  submitCourseApi,
  updateCourseApi,
  type BackendCourseDetail,
} from "../../../../../services/courses-api";
import {
  createCourseSection,
  createSectionLesson,
  deleteLessonApi,
  deleteSectionApi,
  getCourseSections,
  getSectionLessons,
  reorderCourseSections,
  reorderSectionLessons,
  updateLessonApi,
  updateSectionApi,
  type BackendLesson,
  type BackendLessonType,
  type BackendSection,
} from "../../../../../services/curriculum-api";
import {
  getLessonPlayback,
  resolvePlaybackManifestUrl,
  testR2Connection,
  uploadAndProcessLessonVideo,
  type VideoStatus,
} from "../../../../../services/vod-api";

type SectionWithLessons = BackendSection & {
  lessons: BackendLesson[];
};

const LEVEL_OPTIONS = [
  "Co ban",
  "Trung cap",
  "Nang cao",
  "Mọi trình độ",
  "Cơ bản",
  "Trung cấp",
  "Nâng cao",
];

function getCourseStatusLabel(status: string): string {
  switch (status) {
    case "DaDuyet":
      return "Đã duyệt / Xuất bản";
    case "ChoDuyet":
      return "Chờ duyệt";
    case "TuChoi":
      return "Bị từ chối";
    default:
      return "Bản nháp";
  }
}

export default function EditInstructorCoursePage() {
  const params = useParams<{ id: string }>();
  const courseId = String(params?.id ?? "");
  const auth = useAuthSession();
  const storedCourses = useStoredInstructorCourses();

  const localCourse = storedCourses.find(
    (item) => String(item.id) === courseId,
  );
  const parsedCourseIdNum = Number(courseId);
  const isLikelyLocalOnlyId =
    Boolean(localCourse) &&
    (!Number.isFinite(parsedCourseIdNum) || parsedCourseIdNum >= 1_000_000_000_000);

  const [fallbackLocalMode, setFallbackLocalMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [course, setCourse] = useState<BackendCourseDetail | null>(null);
  const [sections, setSections] = useState<SectionWithLessons[]>([]);

  // Form state khóa học
  const [tenKhoaHoc, setTenKhoaHoc] = useState("");
  const [duongDan, setDuongDan] = useState("");
  const [maDanhMuc, setMaDanhMuc] = useState<number>(1);
  const [moTaNgan, setMoTaNgan] = useState("");
  const [moTaChiTiet, setMoTaChiTiet] = useState("");
  const [anhBia, setAnhBia] = useState("");
  const [giaGoc, setGiaGoc] = useState("");
  const [giaKhuyenMai, setGiaKhuyenMai] = useState("");
  const [trinhDo, setTrinhDo] = useState("Co ban");
  const [isSavingCourse, setIsSavingCourse] = useState(false);
  const [isSubmittingCourse, setIsSubmittingCourse] = useState(false);

  // Thêm chương mới
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [editingSectionTitles, setEditingSectionTitles] = useState<
    Record<number, string>
  >({});

  // Form thêm bài học theo chương
  const [newLessonForms, setNewLessonForms] = useState<
    Record<
      number,
      {
        tenBaiHoc: string;
        loaiBaiHoc: BackendLessonType;
        thoiLuongGiay: string;
        duongDanNoiDung: string;
        noiDungVanBan: string;
        laBaiHocXemThu: boolean;
      }
    >
  >({});

  // Trạng thái upload VOD per lessonId
  const [vodProgress, setVodProgress] = useState<Record<number, number>>({});
  const [vodStatuses, setVodStatuses] = useState<Record<number, VideoStatus>>({});
  const [vodErrors, setVodErrors] = useState<Record<number, string>>({});
  const [previewPlayback, setPreviewPlayback] = useState<{
    title: string;
    url: string;
  } | null>(null);
  const [r2Status, setR2Status] = useState<string>("");

  const loadAll = useCallback(async () => {
    if (
      !courseId ||
      auth.status !== "signed-in" ||
      !auth.user ||
      auth.user.role !== "GiangVien" ||
      isLikelyLocalOnlyId
    ) {
      return;
    }
    setIsLoading(true);
    setLoadError("");
    try {
      const [cats, courseDetail, rawSections] = await Promise.all([
        getCategories().catch(() => []),
        getCourseById(courseId),
        getCourseSections(courseId),
      ]);

      if (
        typeof courseDetail.maGiangVien !== "number" ||
        courseDetail.maGiangVien !== auth.user.id
      ) {
        setCourse(null);
        setLoadError(
          "Bạn không có quyền chỉnh sửa khóa học này. Chỉ giảng viên đã tạo ra khóa học mới có thể chỉnh sửa.",
        );
        return;
      }

      const sectionsWithLessons = await Promise.all(
        rawSections.map(async (sec) => {
          const lessons = await getSectionLessons(sec.maChuongHoc).catch(
            () => [],
          );
          return { ...sec, lessons };
        }),
      );

      setCategories(cats);
      setCourse(courseDetail);
      setSections(sectionsWithLessons);
      setTenKhoaHoc(courseDetail.tenKhoaHoc);
      setDuongDan(courseDetail.duongDan);
      setMaDanhMuc(courseDetail.maDanhMuc);
      setMoTaNgan(courseDetail.moTaNgan ?? "");
      setMoTaChiTiet(courseDetail.moTaChiTiet ?? "");
      setAnhBia(courseDetail.anhBia ?? "");
      setGiaGoc(String(Number(courseDetail.giaGoc) || 0));
      setGiaKhuyenMai(
        courseDetail.giaKhuyenMai !== null &&
          courseDetail.giaKhuyenMai !== undefined
          ? String(Number(courseDetail.giaKhuyenMai) || 0)
          : "",
      );
      setTrinhDo(courseDetail.trinhDo ?? "Co ban");

      const sectionTitleMap: Record<number, string> = {};
      const statusMap: Record<number, VideoStatus> = {};
      sectionsWithLessons.forEach((sec) => {
        sectionTitleMap[sec.maChuongHoc] = sec.tenChuong;
        sec.lessons.forEach((lesson) => {
          if (lesson.trangThaiVideo) {
            statusMap[lesson.maBaiHoc] = lesson.trangThaiVideo;
          }
        });
      });
      setEditingSectionTitles(sectionTitleMap);
      setVodStatuses((prev) => ({ ...prev, ...statusMap }));
    } catch (err) {
      if (localCourse) {
        setFallbackLocalMode(true);
        return;
      }
      const rawMessage = getFriendlyApiErrorMessage(
        err,
        "Không thể tải dữ liệu khóa học từ máy chủ.",
      );
      setLoadError(
        rawMessage === "Failed to fetch"
          ? "Không thể kết nối máy chủ API khóa học (http://localhost:3001) hoặc không tìm thấy khóa học cục bộ."
          : rawMessage,
      );
    } finally {
      setIsLoading(false);
    }
  }, [auth.status, auth.user, courseId, isLikelyLocalOnlyId, localCourse]);

  useEffect(() => {
    if (
      auth.status !== "signed-in" ||
      !auth.user ||
      auth.user.role !== "GiangVien" ||
      isLikelyLocalOnlyId
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void loadAll();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [auth.status, auth.user, isLikelyLocalOnlyId, loadAll]);

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setIsSavingCourse(true);
    try {
      const updated = await updateCourseApi(courseId, {
        tenKhoaHoc: tenKhoaHoc.trim(),
        duongDan: duongDan.trim() || slugifyVietnamese(tenKhoaHoc),
        maDanhMuc,
        moTaNgan: moTaNgan.trim(),
        moTaChiTiet: moTaChiTiet.trim(),
        anhBia: anhBia.trim(),
        giaGoc: giaGoc === "" ? undefined : Math.max(0, Number(giaGoc) || 0),
        giaKhuyenMai:
          giaKhuyenMai === ""
            ? undefined
            : Math.max(0, Number(giaKhuyenMai) || 0),
        trinhDo,
      });
      setCourse(updated);
      setToast("Đã lưu thông tin khóa học lên máy chủ.");
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể cập nhật khóa học."),
      );
    } finally {
      setIsSavingCourse(false);
    }
  };

  const handleSubmitForReview = async () => {
    setActionError("");
    setIsSubmittingCourse(true);
    try {
      const updated = await submitCourseApi(courseId);
      setCourse(updated);
      setToast("Đã gửi khóa học chờ Admin phê duyệt.");
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể gửi duyệt khóa học."),
      );
    } finally {
      setIsSubmittingCourse(false);
    }
  };

  const handleCreateSection = async () => {
    const title = newSectionTitle.trim();
    if (!title) return;
    setActionError("");
    try {
      const created = await createCourseSection(courseId, {
        tenChuong: title,
        thuTu: sections.length + 1,
      });
      setSections((prev) => [...prev, { ...created, lessons: [] }]);
      setEditingSectionTitles((prev) => ({
        ...prev,
        [created.maChuongHoc]: created.tenChuong,
      }));
      setNewSectionTitle("");
      setToast(`Đã thêm chương "${created.tenChuong}".`);
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể tạo chương mới."),
      );
    }
  };

  const handleRenameSection = async (sectionId: number) => {
    const title = (editingSectionTitles[sectionId] ?? "").trim();
    if (!title) return;
    setActionError("");
    try {
      const updated = await updateSectionApi(sectionId, { tenChuong: title });
      setSections((prev) =>
        prev.map((sec) =>
          sec.maChuongHoc === sectionId
            ? { ...sec, tenChuong: updated.tenChuong }
            : sec,
        ),
      );
      setToast("Đã cập nhật tên chương.");
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể cập nhật chương."),
      );
    }
  };

  const handleDeleteSection = async (sectionId: number, title: string) => {
    if (!confirm(`Xóa chương "${title}" và toàn bộ bài học bên trong?`)) {
      return;
    }
    setActionError("");
    try {
      await deleteSectionApi(sectionId);
      setSections((prev) =>
        prev.filter((sec) => sec.maChuongHoc !== sectionId),
      );
      setToast(`Đã xóa chương "${title}".`);
    } catch (err) {
      setActionError(getFriendlyApiErrorMessage(err, "Không thể xóa chương."));
    }
  };

  const handleMoveSection = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    const nextSections = [...sections];
    const [moved] = nextSections.splice(index, 1);
    nextSections.splice(target, 0, moved);
    const reorderedIds = nextSections.map((sec) => sec.maChuongHoc);

    setSections(
      nextSections.map((sec, idx) => ({ ...sec, thuTu: idx + 1 })),
    );
    try {
      await reorderCourseSections(courseId, reorderedIds);
      setToast("Đã cập nhật thứ tự chương.");
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể sắp xếp lại chương."),
      );
      void loadAll();
    }
  };

  const getNewLessonDraft = (sectionId: number) =>
    newLessonForms[sectionId] ?? {
      tenBaiHoc: "",
      loaiBaiHoc: "Video" as BackendLessonType,
      thoiLuongGiay: "300",
      duongDanNoiDung: "",
      noiDungVanBan: "",
      laBaiHocXemThu: false,
    };

  const handleAddLesson = async (sectionId: number) => {
    const draft = getNewLessonDraft(sectionId);
    if (!draft.tenBaiHoc.trim()) {
      setActionError("Vui lòng nhập tên bài học.");
      return;
    }
    const targetSection = sections.find((s) => s.maChuongHoc === sectionId);
    const nextOrder = (targetSection?.lessons.length ?? 0) + 1;
    setActionError("");

    try {
      const created = await createSectionLesson(sectionId, {
        tenBaiHoc: draft.tenBaiHoc.trim(),
        loaiBaiHoc: draft.loaiBaiHoc,
        thuTu: nextOrder,
        thoiLuongGiay: Math.max(0, Number(draft.thoiLuongGiay) || 0),
        duongDanNoiDung: draft.duongDanNoiDung.trim() || undefined,
        noiDungVanBan: draft.noiDungVanBan.trim() || undefined,
        laBaiHocXemThu: draft.laBaiHocXemThu,
        batBuocHoanThanh: true,
      });
      setSections((prev) =>
        prev.map((sec) =>
          sec.maChuongHoc === sectionId
            ? { ...sec, lessons: [...sec.lessons, created] }
            : sec,
        ),
      );
      setNewLessonForms((prev) => ({
        ...prev,
        [sectionId]: {
          tenBaiHoc: "",
          loaiBaiHoc: "Video",
          thoiLuongGiay: "300",
          duongDanNoiDung: "",
          noiDungVanBan: "",
          laBaiHocXemThu: false,
        },
      }));
      setToast(`Đã thêm bài học "${created.tenBaiHoc}".`);
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể thêm bài học."),
      );
    }
  };

  const handleTogglePreviewLesson = async (
    sectionId: number,
    lesson: BackendLesson,
  ) => {
    setActionError("");
    try {
      const updated = await updateLessonApi(lesson.maBaiHoc, {
        laBaiHocXemThu: !lesson.laBaiHocXemThu,
      });
      setSections((prev) =>
        prev.map((sec) =>
          sec.maChuongHoc === sectionId
            ? {
                ...sec,
                lessons: sec.lessons.map((l) =>
                  l.maBaiHoc === lesson.maBaiHoc ? updated : l,
                ),
              }
            : sec,
        ),
      );
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể cập nhật bài học."),
      );
    }
  };

  const handleDeleteLesson = async (
    sectionId: number,
    lessonId: number,
    title: string,
  ) => {
    if (!confirm(`Xóa bài học "${title}"?`)) return;
    setActionError("");
    try {
      await deleteLessonApi(lessonId);
      setSections((prev) =>
        prev.map((sec) =>
          sec.maChuongHoc === sectionId
            ? {
                ...sec,
                lessons: sec.lessons.filter((l) => l.maBaiHoc !== lessonId),
              }
            : sec,
        ),
      );
      setToast(`Đã xóa bài học "${title}".`);
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể xóa bài học."),
      );
    }
  };

  const handleMoveLesson = async (
    sectionId: number,
    index: number,
    direction: -1 | 1,
  ) => {
    const sec = sections.find((s) => s.maChuongHoc === sectionId);
    if (!sec) return;
    const target = index + direction;
    if (target < 0 || target >= sec.lessons.length) return;

    const nextLessons = [...sec.lessons];
    const [moved] = nextLessons.splice(index, 1);
    nextLessons.splice(target, 0, moved);
    const lessonIds = nextLessons.map((l) => l.maBaiHoc);

    setSections((prev) =>
      prev.map((s) =>
        s.maChuongHoc === sectionId
          ? {
              ...s,
              lessons: nextLessons.map((l, idx) => ({ ...l, thuTu: idx + 1 })),
            }
          : s,
      ),
    );
    try {
      await reorderSectionLessons(sectionId, lessonIds);
      setToast("Đã cập nhật thứ tự bài học.");
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể sắp xếp lại bài học."),
      );
      void loadAll();
    }
  };

  const pollVodUntilSettled = (lessonId: number) => {
    let attempts = 0;
    const poll = () => {
      attempts += 1;
      if (attempts > 20) return;
      getLessonPlayback(lessonId)
        .then((pb) => {
          setVodStatuses((prev) => ({ ...prev, [lessonId]: pb.videoStatus }));
          if (pb.videoStatus === "READY") {
            setToast(`Video bài học #${lessonId} đã chuyển mã HLS sẵn sàng.`);
            return;
          }
          if (pb.videoStatus === "FAILED") {
            setVodErrors((prev) => ({
              ...prev,
              [lessonId]: "FFmpeg xử lý HLS thất bại.",
            }));
            return;
          }
          window.setTimeout(poll, 4000);
        })
        .catch(() => {});
    };
    window.setTimeout(poll, 4000);
  };

  const handleUploadLessonVideo = async (
    lesson: BackendLesson,
    file: File,
  ) => {
    const lessonId = lesson.maBaiHoc;
    setVodErrors((prev) => ({ ...prev, [lessonId]: "" }));
    setVodProgress((prev) => ({ ...prev, [lessonId]: 0 }));
    setVodStatuses((prev) => ({ ...prev, [lessonId]: "UPLOADING" }));

    try {
      await uploadAndProcessLessonVideo({
        lessonId,
        file,
        durationSeconds: lesson.thoiLuongGiay ?? undefined,
        onStatusChange: (status) =>
          setVodStatuses((prev) => ({ ...prev, [lessonId]: status })),
        onProgress: (percent) =>
          setVodProgress((prev) => ({ ...prev, [lessonId]: percent })),
      });
      setVodStatuses((prev) => ({ ...prev, [lessonId]: "PROCESSING" }));
      setToast("Đã tải MP4 lên Cloudflare R2 và đưa vào hàng đợi nén HLS.");
      pollVodUntilSettled(lessonId);
    } catch (err) {
      setVodStatuses((prev) => ({ ...prev, [lessonId]: "FAILED" }));
      setVodErrors((prev) => ({
        ...prev,
        [lessonId]: getFriendlyApiErrorMessage(
          err,
          "Không thể tải video lên R2/HLS.",
        ),
      }));
    }
  };

  const handlePreviewLessonHls = async (lesson: BackendLesson) => {
    setActionError("");
    try {
      const pb = await getLessonPlayback(lesson.maBaiHoc);
      setVodStatuses((prev) => ({
        ...prev,
        [lesson.maBaiHoc]: pb.videoStatus,
      }));
      if (pb.videoStatus !== "READY" || !pb.manifestUrl) {
        setToast(`Trạng thái video hiện tại: ${pb.videoStatus}`);
        return;
      }
      setPreviewPlayback({
        title: lesson.tenBaiHoc,
        url: resolvePlaybackManifestUrl(pb.manifestUrl),
      });
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể lấy link phát HLS."),
      );
    }
  };

  const handleCheckR2 = async () => {
    setR2Status("Đang kiểm tra kết nối R2...");
    try {
      const res = await testR2Connection();
      setR2Status(
        `${res.message || "Kết nối R2 thành công"} (Bucket: ${res.bucket || "default"})`,
      );
    } catch (err) {
      setR2Status(
        getFriendlyApiErrorMessage(err, "Không thể kiểm tra Cloudflare R2."),
      );
    }
  };

  if (auth.status === "loading") {
    return (
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <CircularProgress size={22} />
          <Typography>Đang xác thực tài khoản giảng viên...</Typography>
        </Stack>
      </Container>
    );
  }

  if (
    auth.status !== "signed-in" ||
    !auth.user ||
    auth.user.role !== "GiangVien"
  ) {
    return (
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          Chỉ tài khoản giảng viên mới có quyền truy cập trang chỉnh sửa khóa học.
        </Alert>
        <Button
          component={Link}
          href="/instructor/courses"
          variant="outlined"
          startIcon={<ArrowBackIcon />}
        >
          Quay lại danh sách khóa học
        </Button>
      </Container>
    );
  }

  if ((isLikelyLocalOnlyId || fallbackLocalMode) && localCourse) {
    const isLocalCreator =
      typeof localCourse.ownerId === "number" &&
      localCourse.ownerId === auth.user.id;

    if (!isLocalCreator) {
      return (
        <Container maxWidth="lg" sx={{ py: 5 }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            Bạn không có quyền chỉnh sửa khóa học này. Chỉ giảng viên đã tạo ra khóa học mới có thể chỉnh sửa.
          </Alert>
          <Button
            component={Link}
            href="/instructor/courses"
            variant="outlined"
            startIcon={<ArrowBackIcon />}
          >
            Quay lại danh sách khóa học
          </Button>
        </Container>
      );
    }

    return (
      <InstructorLocalCourseEditForm
        key={String(localCourse.id)}
        initialCourse={localCourse}
      />
    );
  }

  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <CircularProgress size={22} />
          <Typography>Đang tải chi tiết khóa học...</Typography>
        </Stack>
      </Container>
    );
  }

  if (loadError || !course) {
    return (
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {loadError || "Không tìm thấy khóa học."}
        </Alert>
        <Button
          component={Link}
          href="/instructor/courses"
          variant="outlined"
          startIcon={<ArrowBackIcon />}
        >
          Quay lại danh sách khóa học
        </Button>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{
          mb: 3,
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", sm: "center" },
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
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>
              Chỉnh sửa khóa học #{course.maKhoaHoc}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 0.5, alignItems: "center" }}>
              <Chip
                size="small"
                label={getCourseStatusLabel(course.trangThai)}
                color={
                  course.trangThai === "DaDuyet"
                    ? "success"
                    : course.trangThai === "ChoDuyet"
                      ? "warning"
                      : course.trangThai === "TuChoi"
                        ? "error"
                        : "default"
                }
              />
              {course.lyDoTuChoi ? (
                <Typography variant="caption" color="error">
                  Lý do từ chối: {course.lyDoTuChoi}
                </Typography>
              ) : null}
            </Stack>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
          <Button
            variant="outlined"
            startIcon={<CloudDoneIcon />}
            onClick={() => void handleCheckR2()}
            sx={{ textTransform: "none" }}
          >
            Kiểm tra R2
          </Button>
          <Button
            variant="contained"
            component={Link}
            href={`/learn/${course.maKhoaHoc}`}
            startIcon={<PlayIcon />}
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
            variant="outlined"
            component={Link}
            href={`/courses/${course.maKhoaHoc}`}
            startIcon={<VisibilityIcon />}
            sx={{ textTransform: "none" }}
          >
            Xem trang khóa học
          </Button>
          {(course.trangThai === "BanNhap" ||
            course.trangThai === "TuChoi") && (
            <Button
              variant="contained"
              color="secondary"
              startIcon={<SendIcon />}
              disabled={isSubmittingCourse}
              onClick={() => void handleSubmitForReview()}
              sx={{ textTransform: "none", fontWeight: 700 }}
            >
              {isSubmittingCourse ? "Đang gửi..." : "Gửi duyệt khóa học"}
            </Button>
          )}
        </Stack>
      </Stack>

      {r2Status && (
        <Alert severity="info" sx={{ mb: 2 }} onClose={() => setR2Status("")}>
          {r2Status}
        </Alert>
      )}
      {actionError && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          onClose={() => setActionError("")}
        >
          {actionError}
        </Alert>
      )}

      <Stack spacing={4}>
        {/* 1. Thông tin cơ bản khóa học */}
        <Paper component="form" onSubmit={handleSaveCourse} sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }} gutterBottom>
            1. Thông tin khóa học (PUT /courses/{course.maKhoaHoc})
          </Typography>
          <Divider sx={{ mb: 3 }} />

          <Stack spacing={2.5}>
            <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
              <TextField
                label="Tên khóa học *"
                fullWidth
                required
                value={tenKhoaHoc}
                onChange={(e) => setTenKhoaHoc(e.target.value)}
              />
              <TextField
                label="Đường dẫn (Slug) *"
                fullWidth
                required
                value={duongDan}
                onChange={(e) => setDuongDan(e.target.value)}
              />
            </Stack>

            <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
              <FormControl fullWidth>
                <InputLabel>Danh mục *</InputLabel>
                <Select
                  label="Danh mục *"
                  value={maDanhMuc}
                  onChange={(e) => setMaDanhMuc(Number(e.target.value))}
                >
                  {(categories.length > 0
                    ? categories
                    : [
                        { maDanhMuc: 1, tenDanhMuc: "Lập trình" },
                        { maDanhMuc: 2, tenDanhMuc: "Thiết kế" },
                        { maDanhMuc: 3, tenDanhMuc: "Kinh doanh" },
                        { maDanhMuc: 4, tenDanhMuc: "Marketing" },
                        { maDanhMuc: 5, tenDanhMuc: "Phát triển bản thân" },
                      ]
                  ).map((cat) => (
                    <MenuItem key={cat.maDanhMuc} value={cat.maDanhMuc}>
                      {cat.tenDanhMuc}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl fullWidth>
                <InputLabel>Trình độ</InputLabel>
                <Select
                  label="Trình độ"
                  value={trinhDo}
                  onChange={(e) => setTrinhDo(e.target.value)}
                >
                  {LEVEL_OPTIONS.map((lvl) => (
                    <MenuItem key={lvl} value={lvl}>
                      {lvl}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
              <TextField
                label="Giá gốc (VNĐ)"
                type="number"
                fullWidth
                value={giaGoc}
                onChange={(e) => setGiaGoc(e.target.value)}
              />
              <TextField
                label="Giá khuyến mãi (VNĐ)"
                type="number"
                fullWidth
                value={giaKhuyenMai}
                onChange={(e) => setGiaKhuyenMai(e.target.value)}
              />
              <TextField
                label="URL ảnh bìa"
                fullWidth
                value={anhBia}
                onChange={(e) => setAnhBia(e.target.value)}
                placeholder="https://..."
              />
            </Stack>

            <TextField
              label="Mô tả ngắn"
              fullWidth
              value={moTaNgan}
              onChange={(e) => setMoTaNgan(e.target.value)}
            />
            <TextField
              label="Mô tả chi tiết"
              fullWidth
              multiline
              rows={4}
              value={moTaChiTiet}
              onChange={(e) => setMoTaChiTiet(e.target.value)}
            />

            <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
              <Button
                type="submit"
                variant="contained"
                startIcon={<SaveIcon />}
                disabled={isSavingCourse}
                sx={{ textTransform: "none", fontWeight: 700 }}
              >
                {isSavingCourse ? "Đang lưu..." : "Lưu thông tin khóa học"}
              </Button>
            </Box>
          </Stack>
        </Paper>

        {/* 2. Chương học & Bài giảng + VOD */}
        <Paper sx={{ p: 3 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{
              justifyContent: "space-between",
              alignItems: { xs: "flex-start", sm: "center" },
              mb: 2,
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              2. Chương học, Bài giảng & Upload Video Cloudflare R2
            </Typography>
            <Button
              size="small"
              startIcon={<RefreshIcon />}
              onClick={() => void loadAll()}
              sx={{ textTransform: "none" }}
            >
              Đồng bộ lại
            </Button>
          </Stack>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 3 }}>
            <TextField
              size="small"
              fullWidth
              label="Tên chương mới"
              placeholder="Ví dụ: Chương 1: Giới thiệu tổng quan"
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
            />
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => void handleCreateSection()}
              sx={{ textTransform: "none", whiteSpace: "nowrap" }}
            >
              Thêm chương
            </Button>
          </Stack>

          <Stack spacing={3}>
            {sections.map((section, secIndex) => {
              const lessonDraft = getNewLessonDraft(section.maChuongHoc);
              return (
                <Paper
                  key={section.maChuongHoc}
                  variant="outlined"
                  sx={{ p: 2.5, bgcolor: "#fafafa" }}
                >
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={1.5}
                    sx={{ alignItems: { sm: "center" }, mb: 2 }}
                  >
                    <Chip
                      label={`Chương ${section.thuTu}`}
                      size="small"
                      color="primary"
                    />
                    <TextField
                      size="small"
                      fullWidth
                      value={
                        editingSectionTitles[section.maChuongHoc] ??
                        section.tenChuong
                      }
                      onChange={(e) =>
                        setEditingSectionTitles((prev) => ({
                          ...prev,
                          [section.maChuongHoc]: e.target.value,
                        }))
                      }
                    />
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Lưu tên chương">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() =>
                            void handleRenameSection(section.maChuongHoc)
                          }
                        >
                          <SaveIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Chuyển lên">
                        <span>
                          <IconButton
                            size="small"
                            disabled={secIndex === 0}
                            onClick={() => void handleMoveSection(secIndex, -1)}
                          >
                            <ArrowUpIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Chuyển xuống">
                        <span>
                          <IconButton
                            size="small"
                            disabled={secIndex === sections.length - 1}
                            onClick={() => void handleMoveSection(secIndex, 1)}
                          >
                            <ArrowDownIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Xóa chương">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() =>
                            void handleDeleteSection(
                              section.maChuongHoc,
                              section.tenChuong,
                            )
                          }
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>

                  {/* Danh sách bài học trong chương */}
                  <Stack spacing={1.5} sx={{ pl: { sm: 2 }, mb: 2 }}>
                    {section.lessons.map((lesson, lesIndex) => {
                      const status =
                        vodStatuses[lesson.maBaiHoc] ??
                        lesson.trangThaiVideo ??
                        undefined;
                      const progress = vodProgress[lesson.maBaiHoc];
                      const vodErr = vodErrors[lesson.maBaiHoc];
                      return (
                        <Paper
                          key={lesson.maBaiHoc}
                          variant="outlined"
                          sx={{ p: 2, bgcolor: "#fff" }}
                        >
                          <Stack
                            direction={{ xs: "column", md: "row" }}
                            spacing={1.5}
                            sx={{
                              justifyContent: "space-between",
                              alignItems: { md: "center" },
                            }}
                          >
                            <Box sx={{ flex: 1 }}>
                              <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{ alignItems: "center", flexWrap: "wrap" }}
                              >
                                <Typography
                                  variant="subtitle2"
                                  sx={{ fontWeight: 700 }}
                                >
                                  #{lesson.maBaiHoc} · {lesson.tenBaiHoc}
                                </Typography>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={lesson.loaiBaiHoc}
                                />
                                {lesson.laBaiHocXemThu && (
                                  <Chip
                                    size="small"
                                    color="info"
                                    label="Xem thử"
                                  />
                                )}
                                {status && (
                                  <Chip
                                    size="small"
                                    label={`VOD: ${status}`}
                                    color={
                                      status === "READY"
                                        ? "success"
                                        : status === "FAILED"
                                          ? "error"
                                          : "warning"
                                    }
                                  />
                                )}
                              </Stack>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Thứ tự: {lesson.thuTu} · Thời lượng:{" "}
                                {lesson.thoiLuongGiay ?? 0} giây
                              </Typography>
                            </Box>

                            <Stack
                              direction="row"
                              spacing={1}
                              useFlexGap
                              sx={{ alignItems: "center", flexWrap: "wrap" }}
                            >
                              <FormControlLabel
                                control={
                                  <Checkbox
                                    size="small"
                                    checked={Boolean(lesson.laBaiHocXemThu)}
                                    onChange={() =>
                                      void handleTogglePreviewLesson(
                                        section.maChuongHoc,
                                        lesson,
                                      )
                                    }
                                  />
                                }
                                label={
                                  <Typography variant="caption">
                                    Xem thử
                                  </Typography>
                                }
                              />

                              {lesson.loaiBaiHoc === "Video" && (
                                <>
                                  <Button
                                    component="label"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<CloudUploadIcon />}
                                    sx={{ textTransform: "none" }}
                                  >
                                    Upload MP4 lên R2
                                    <input
                                      type="file"
                                      hidden
                                      accept="video/mp4,video/*"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          void handleUploadLessonVideo(
                                            lesson,
                                            file,
                                          );
                                        }
                                        e.target.value = "";
                                      }}
                                    />
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="contained"
                                    startIcon={<PlayIcon />}
                                    onClick={() =>
                                      void handlePreviewLessonHls(lesson)
                                    }
                                    sx={{ textTransform: "none" }}
                                  >
                                    Phát HLS
                                  </Button>
                                </>
                              )}

                              <IconButton
                                size="small"
                                disabled={lesIndex === 0}
                                onClick={() =>
                                  void handleMoveLesson(
                                    section.maChuongHoc,
                                    lesIndex,
                                    -1,
                                  )
                                }
                              >
                                <ArrowUpIcon fontSize="small" />
                              </IconButton>
                              <IconButton
                                size="small"
                                disabled={lesIndex === section.lessons.length - 1}
                                onClick={() =>
                                  void handleMoveLesson(
                                    section.maChuongHoc,
                                    lesIndex,
                                    1,
                                  )
                                }
                              >
                                <ArrowDownIcon fontSize="small" />
                              </IconButton>
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() =>
                                  void handleDeleteLesson(
                                    section.maChuongHoc,
                                    lesson.maBaiHoc,
                                    lesson.tenBaiHoc,
                                  )
                                }
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Stack>
                          </Stack>

                          {status === "UPLOADING" &&
                            typeof progress === "number" && (
                              <LinearProgress
                                variant="determinate"
                                value={progress}
                                sx={{ mt: 1.5 }}
                              />
                            )}
                          {vodErr && (
                            <Typography
                              variant="caption"
                              color="error"
                              sx={{ display: "block", mt: 1 }}
                            >
                              {vodErr}
                            </Typography>
                          )}
                        </Paper>
                      );
                    })}

                    {/* Form thêm bài học vào chương */}
                    <Paper
                      variant="outlined"
                      sx={{ p: 2, borderStyle: "dashed", bgcolor: "#fff" }}
                    >
                      <Stack spacing={1.5}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          Thêm bài học mới vào &quot;{section.tenChuong}&quot;
                        </Typography>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                          <TextField
                            size="small"
                            fullWidth
                            label="Tên bài học *"
                            value={lessonDraft.tenBaiHoc}
                            onChange={(e) =>
                              setNewLessonForms((prev) => ({
                                ...prev,
                                [section.maChuongHoc]: {
                                  ...lessonDraft,
                                  tenBaiHoc: e.target.value,
                                },
                              }))
                            }
                          />
                          <FormControl size="small" sx={{ minWidth: 130 }}>
                            <InputLabel>Loại</InputLabel>
                            <Select
                              label="Loại"
                              value={lessonDraft.loaiBaiHoc}
                              onChange={(e) =>
                                setNewLessonForms((prev) => ({
                                  ...prev,
                                  [section.maChuongHoc]: {
                                    ...lessonDraft,
                                    loaiBaiHoc: e.target
                                      .value as BackendLessonType,
                                  },
                                }))
                              }
                            >
                              <MenuItem value="Video">Video</MenuItem>
                              <MenuItem value="VanBan">Văn bản</MenuItem>
                              <MenuItem value="TaiLieu">Tài liệu</MenuItem>
                            </Select>
                          </FormControl>
                          <TextField
                            size="small"
                            type="number"
                            label="Thời lượng (giây)"
                            sx={{ width: { xs: "100%", sm: 160 } }}
                            value={lessonDraft.thoiLuongGiay}
                            onChange={(e) =>
                              setNewLessonForms((prev) => ({
                                ...prev,
                                [section.maChuongHoc]: {
                                  ...lessonDraft,
                                  thoiLuongGiay: e.target.value,
                                },
                              }))
                            }
                          />
                        </Stack>

                        {lessonDraft.loaiBaiHoc === "VanBan" && (
                          <TextField
                            size="small"
                            fullWidth
                            multiline
                            rows={2}
                            label="Nội dung văn bản bài đọc"
                            value={lessonDraft.noiDungVanBan}
                            onChange={(e) =>
                              setNewLessonForms((prev) => ({
                                ...prev,
                                [section.maChuongHoc]: {
                                  ...lessonDraft,
                                  noiDungVanBan: e.target.value,
                                },
                              }))
                            }
                          />
                        )}

                        {lessonDraft.loaiBaiHoc === "TaiLieu" && (
                          <TextField
                            size="small"
                            fullWidth
                            label="Đường dẫn tài liệu"
                            value={lessonDraft.duongDanNoiDung}
                            onChange={(e) =>
                              setNewLessonForms((prev) => ({
                                ...prev,
                                [section.maChuongHoc]: {
                                  ...lessonDraft,
                                  duongDanNoiDung: e.target.value,
                                },
                              }))
                            }
                          />
                        )}

                        <Stack
                          direction="row"
                          sx={{
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <FormControlLabel
                            control={
                              <Checkbox
                                size="small"
                                checked={lessonDraft.laBaiHocXemThu}
                                onChange={(e) =>
                                  setNewLessonForms((prev) => ({
                                    ...prev,
                                    [section.maChuongHoc]: {
                                      ...lessonDraft,
                                      laBaiHocXemThu: e.target.checked,
                                    },
                                  }))
                                }
                              />
                            }
                            label="Cho phép xem thử miễn phí"
                          />
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<AddIcon />}
                            onClick={() =>
                              void handleAddLesson(section.maChuongHoc)
                            }
                            sx={{ textTransform: "none", fontWeight: 700 }}
                          >
                            Tạo bài học
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </Paper>
      </Stack>

      <Dialog
        open={Boolean(previewPlayback)}
        onClose={() => setPreviewPlayback(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Xem trước HLS: {previewPlayback?.title}
        </DialogTitle>
        <DialogContent>
          {previewPlayback && (
            <Box sx={{ width: "100%", bgcolor: "#000", borderRadius: 1, overflow: "hidden" }}>
              <HlsVideoPlayer
                src={resolvePlaybackManifestUrl(previewPlayback.url)}
                ariaLabel={previewPlayback.title}
                autoPlay
              />
            </Box>
          )}
        </DialogContent>
      </Dialog>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3500}
        onClose={() => setToast("")}
        message={toast}
      />
    </Container>
  );
}
