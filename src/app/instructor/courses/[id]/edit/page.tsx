"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
import { getMediaBlob, saveMedia } from "../../../../../lib/media-store";
import { useAuthSession } from "../../../../../lib/use-auth-session";
import { useStoredInstructorCourses } from "../../../../../lib/use-catalog-courses";
import {
  ApiRequestError,
  getFriendlyApiErrorMessage,
} from "../../../../../services/api";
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
  const [bottomSectionTitle, setBottomSectionTitle] = useState("");
  const [isCreatingSection, setIsCreatingSection] = useState(false);
  const [editingSectionTitles, setEditingSectionTitles] = useState<
    Record<number, string>
  >({});

  // Chỉnh sửa từng bài học
  const [editingLessonDrafts, setEditingLessonDrafts] = useState<
    Record<
      number,
      {
        tenBaiHoc: string;
        loaiBaiHoc: BackendLessonType;
        thoiLuongGiay: string;
        duongDanNoiDung: string;
        noiDungVanBan: string;
      }
    >
  >({});
  const [savingLessonId, setSavingLessonId] = useState<number | null>(null);
  const [localVideoPreviews, setLocalVideoPreviews] = useState<
    Record<number, string>
  >({});
  const localVideoPreviewUrlsRef = useRef<string[]>([]);

  // Form thêm bài học theo chương
  const [creatingLessonSectionId, setCreatingLessonSectionId] = useState<
    number | null
  >(null);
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
        videoFile?: File | null;
      }
    >
  >({});

  // Trạng thái upload VOD per lessonId
  const [vodProgress, setVodProgress] = useState<Record<number, number>>({});
  const [vodStatuses, setVodStatuses] = useState<Record<number, VideoStatus>>({});
  const [vodErrors, setVodErrors] = useState<Record<number, string>>({});
  const [vodFallbackAvailable, setVodFallbackAvailable] = useState<
    Record<number, boolean>
  >({});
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
      const lessonDraftMap: Record<
        number,
        {
          tenBaiHoc: string;
          loaiBaiHoc: BackendLessonType;
          thoiLuongGiay: string;
          duongDanNoiDung: string;
          noiDungVanBan: string;
        }
      > = {};
      const statusMap: Record<number, VideoStatus> = {};
      sectionsWithLessons.forEach((sec) => {
        sectionTitleMap[sec.maChuongHoc] = sec.tenChuong;
        sec.lessons.forEach((lesson) => {
          lessonDraftMap[lesson.maBaiHoc] = {
            tenBaiHoc: lesson.tenBaiHoc,
            loaiBaiHoc: lesson.loaiBaiHoc,
            thoiLuongGiay: String(lesson.thoiLuongGiay ?? 0),
            duongDanNoiDung: lesson.duongDanNoiDung ?? "",
            noiDungVanBan: lesson.noiDungVanBan ?? "",
          };
          if (lesson.trangThaiVideo) {
            statusMap[lesson.maBaiHoc] = lesson.trangThaiVideo;
          }
        });
      });
      setEditingSectionTitles(sectionTitleMap);
      setEditingLessonDrafts(lessonDraftMap);
      setVodStatuses((prev) => ({ ...prev, ...statusMap }));

      const fallbackEntries = await Promise.all(
        sectionsWithLessons.flatMap((sec) =>
          sec.lessons
            .filter((lesson) => lesson.loaiBaiHoc === "Video")
            .map(async (lesson) => {
              const blob = await getMediaBlob(
                `media:vod-fallback:${lesson.maBaiHoc}`,
              ).catch(() => null);
              return [lesson.maBaiHoc, Boolean(blob)] as const;
            }),
        ),
      );
      setVodFallbackAvailable(Object.fromEntries(fallbackEntries));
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
    const previewUrls = localVideoPreviewUrlsRef.current;
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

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
    const trimmedTitle = tenKhoaHoc.trim();
    if (!trimmedTitle) {
      setActionError("Tiêu đề khóa học không được để trống.");
      return;
    }

    setIsSavingCourse(true);
    try {
      const normalizedSlug = slugifyVietnamese(duongDan.trim() || trimmedTitle);
      const rawGiaGoc =
        giaGoc === "" ? undefined : Math.max(0, Number(giaGoc) || 0);
      const rawGiaKhuyenMai =
        giaKhuyenMai === ""
          ? undefined
          : Math.max(0, Number(giaKhuyenMai) || 0);

      const payload: Parameters<typeof updateCourseApi>[1] = {
        tenKhoaHoc: trimmedTitle,
        maDanhMuc,
        trinhDo,
      };
      if (normalizedSlug && normalizedSlug !== course?.duongDan) {
        payload.duongDan = normalizedSlug;
      }
      if (moTaNgan.trim()) {
        payload.moTaNgan = moTaNgan.trim();
      }
      if (moTaChiTiet.trim()) {
        payload.moTaChiTiet = moTaChiTiet.trim();
      }
      if (anhBia.trim()) {
        payload.anhBia = anhBia.trim();
      }
      if (rawGiaGoc !== undefined) {
        payload.giaGoc = rawGiaGoc;
      }
      if (rawGiaKhuyenMai !== undefined) {
        payload.giaKhuyenMai = rawGiaKhuyenMai;
      }

      const updated = await updateCourseApi(courseId, payload);
      if (updated && typeof updated === "object") {
        setCourse(updated);
      } else if (course) {
        setCourse({
          ...course,
          ...payload,
        });
      }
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

  const handleCreateSection = async (
    rawTitle?: string,
    clearTarget: "top" | "bottom" = "top",
  ) => {
    const nextNumber = sections.length + 1;
    const title = (rawTitle ?? newSectionTitle).trim() || `Chương ${nextNumber}`;
    const nextOrder =
      sections.reduce((max, sec) => Math.max(max, sec.thuTu || 0), 0) + 1;
    setActionError("");
    setIsCreatingSection(true);
    try {
      const created = await createCourseSection(courseId, {
        tenChuong: title,
        thuTu: nextOrder,
      });
      setSections((prev) => [...prev, { ...created, lessons: [] }]);
      setEditingSectionTitles((prev) => ({
        ...prev,
        [created.maChuongHoc]: created.tenChuong,
      }));
      if (clearTarget === "bottom") {
        setBottomSectionTitle("");
      } else {
        setNewSectionTitle("");
      }
      setToast(`Đã thêm chương "${created.tenChuong}".`);
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể tạo chương mới."),
      );
    } finally {
      setIsCreatingSection(false);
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
      videoFile: null as File | null,
    };

  const handleSelectNewLessonVideo = (sectionId: number, file?: File) => {
    if (!file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, "");
    setNewLessonForms((prev) => {
      const current = prev[sectionId] ?? {
        tenBaiHoc: "",
        loaiBaiHoc: "Video" as BackendLessonType,
        thoiLuongGiay: "300",
        duongDanNoiDung: "",
        noiDungVanBan: "",
        laBaiHocXemThu: false,
      };
      return {
        ...prev,
        [sectionId]: {
          ...current,
          loaiBaiHoc: "Video",
          tenBaiHoc: current.tenBaiHoc.trim() ? current.tenBaiHoc : baseName,
          videoFile: file,
        },
      };
    });

    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.preload = "metadata";
    const cleanup = () => {
      probe.onloadedmetadata = null;
      probe.onerror = null;
      probe.removeAttribute("src");
      probe.load();
      URL.revokeObjectURL(objectUrl);
    };
    probe.onloadedmetadata = () => {
      const seconds = Math.round(probe.duration || 0);
      if (seconds > 0) {
        setNewLessonForms((prev) => {
          const current = prev[sectionId];
          if (!current || current.videoFile !== file) return prev;
          return {
            ...prev,
            [sectionId]: {
              ...current,
              thoiLuongGiay: String(seconds),
            },
          };
        });
      }
      cleanup();
    };
    probe.onerror = cleanup;
    probe.src = objectUrl;
  };

  const handleAddLesson = async (sectionId: number) => {
    const draft = getNewLessonDraft(sectionId);
    const resolvedTitle =
      draft.tenBaiHoc.trim() ||
      (draft.videoFile ? draft.videoFile.name.replace(/\.[^/.]+$/, "") : "");
    if (!resolvedTitle) {
      setActionError("Vui lòng nhập tên bài học hoặc chọn file video.");
      return;
    }
    const targetSection = sections.find((s) => s.maChuongHoc === sectionId);
    const nextOrder = (targetSection?.lessons.length ?? 0) + 1;
    setActionError("");
    setCreatingLessonSectionId(sectionId);

    try {
      const created = await createSectionLesson(sectionId, {
        tenBaiHoc: resolvedTitle,
        loaiBaiHoc: draft.loaiBaiHoc,
        thuTu: nextOrder,
        thoiLuongGiay: Math.max(0, Number(draft.thoiLuongGiay) || 0),
        duongDanNoiDung: draft.duongDanNoiDung.trim() || undefined,
        noiDungVanBan: draft.noiDungVanBan.trim() || undefined,
        laBaiHocXemThu: draft.laBaiHocXemThu,
        batBuocHoanThanh: true,
      });
      const pendingVideoFile =
        draft.loaiBaiHoc === "Video" ? draft.videoFile : null;

      setSections((prev) =>
        prev.map((sec) =>
          sec.maChuongHoc === sectionId
            ? { ...sec, lessons: [...sec.lessons, created] }
            : sec,
        ),
      );
      setEditingLessonDrafts((prev) => ({
        ...prev,
        [created.maBaiHoc]: {
          tenBaiHoc: created.tenBaiHoc,
          loaiBaiHoc: created.loaiBaiHoc,
          thoiLuongGiay: String(created.thoiLuongGiay ?? 0),
          duongDanNoiDung: created.duongDanNoiDung ?? "",
          noiDungVanBan: created.noiDungVanBan ?? "",
        },
      }));
      setNewLessonForms((prev) => ({
        ...prev,
        [sectionId]: {
          tenBaiHoc: "",
          loaiBaiHoc: "Video",
          thoiLuongGiay: "300",
          duongDanNoiDung: "",
          noiDungVanBan: "",
          laBaiHocXemThu: false,
          videoFile: null,
        },
      }));
      setToast(
        pendingVideoFile
          ? `Đã tạo bài học "${created.tenBaiHoc}", đang tải video lên R2...`
          : `Đã thêm bài học "${created.tenBaiHoc}".`,
      );

      if (pendingVideoFile) {
        void handleUploadLessonVideo(sectionId, created, pendingVideoFile);
      }
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể thêm bài học."),
      );
    } finally {
      setCreatingLessonSectionId(null);
    }
  };

  const getLessonEditDraft = (lesson: BackendLesson) =>
    editingLessonDrafts[lesson.maBaiHoc] ?? {
      tenBaiHoc: lesson.tenBaiHoc,
      loaiBaiHoc: lesson.loaiBaiHoc,
      thoiLuongGiay: String(lesson.thoiLuongGiay ?? 0),
      duongDanNoiDung: lesson.duongDanNoiDung ?? "",
      noiDungVanBan: lesson.noiDungVanBan ?? "",
    };

  const handleSaveLesson = async (
    sectionId: number,
    lesson: BackendLesson,
  ) => {
    const draft = getLessonEditDraft(lesson);
    const trimmedTitle = draft.tenBaiHoc.trim();
    if (!trimmedTitle) {
      setActionError("Tên bài học không được để trống.");
      return;
    }

    const nextDuration = Math.max(0, Math.floor(Number(draft.thoiLuongGiay) || 0));
    const payload: Parameters<typeof updateLessonApi>[1] = {
      tenBaiHoc: trimmedTitle,
      thoiLuongGiay: nextDuration,
    };
    if (draft.loaiBaiHoc !== lesson.loaiBaiHoc) {
      payload.loaiBaiHoc = draft.loaiBaiHoc;
    }
    if (draft.loaiBaiHoc === "TaiLieu" && draft.duongDanNoiDung.trim()) {
      payload.duongDanNoiDung = draft.duongDanNoiDung.trim();
    }
    if (draft.loaiBaiHoc === "VanBan" && draft.noiDungVanBan.trim()) {
      payload.noiDungVanBan = draft.noiDungVanBan.trim();
    }

    setActionError("");
    setSavingLessonId(lesson.maBaiHoc);
    try {
      let updated: BackendLesson | undefined;
      try {
        updated = await updateLessonApi(lesson.maBaiHoc, payload);
      } catch (firstErr) {
        if (
          firstErr instanceof ApiRequestError &&
          firstErr.status === 400 &&
          payload.loaiBaiHoc !== undefined
        ) {
          const fallbackPayload: Parameters<typeof updateLessonApi>[1] = {
            tenBaiHoc: trimmedTitle,
            thoiLuongGiay: nextDuration,
          };
          updated = await updateLessonApi(lesson.maBaiHoc, fallbackPayload);
        } else {
          throw firstErr;
        }
      }

      const mergedUpdated: BackendLesson =
        updated && typeof updated === "object"
          ? { ...lesson, ...updated }
          : {
              ...lesson,
              tenBaiHoc: trimmedTitle,
              loaiBaiHoc: payload.loaiBaiHoc ?? lesson.loaiBaiHoc,
              thoiLuongGiay: nextDuration,
              duongDanNoiDung:
                payload.duongDanNoiDung ?? lesson.duongDanNoiDung,
              noiDungVanBan: payload.noiDungVanBan ?? lesson.noiDungVanBan,
            };

      setSections((prev) =>
        prev.map((sec) =>
          sec.maChuongHoc === sectionId
            ? {
                ...sec,
                lessons: sec.lessons.map((l) =>
                  l.maBaiHoc === lesson.maBaiHoc ? mergedUpdated : l,
                ),
              }
            : sec,
        ),
      );
      setEditingLessonDrafts((prev) => ({
        ...prev,
        [lesson.maBaiHoc]: {
          tenBaiHoc: mergedUpdated.tenBaiHoc,
          loaiBaiHoc: mergedUpdated.loaiBaiHoc,
          thoiLuongGiay: String(mergedUpdated.thoiLuongGiay ?? 0),
          duongDanNoiDung: mergedUpdated.duongDanNoiDung ?? "",
          noiDungVanBan: mergedUpdated.noiDungVanBan ?? "",
        },
      }));
      setToast(`Đã cập nhật bài học "${mergedUpdated.tenBaiHoc}".`);
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể cập nhật bài học."),
      );
    } finally {
      setSavingLessonId(null);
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

  const probeVideoDurationSeconds = (file: File): Promise<number | undefined> =>
    new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(file);
      const video = document.createElement("video");
      video.preload = "metadata";
      const cleanup = (seconds?: number) => {
        video.onloadedmetadata = null;
        video.onerror = null;
        video.removeAttribute("src");
        video.load();
        URL.revokeObjectURL(objectUrl);
        resolve(seconds);
      };
      video.onloadedmetadata = () => {
        const seconds = Math.round(video.duration || 0);
        cleanup(seconds > 0 ? seconds : undefined);
      };
      video.onerror = () => cleanup(undefined);
      video.src = objectUrl;
    });

  const handleUploadLessonVideo = async (
    sectionId: number,
    lesson: BackendLesson,
    file: File,
  ) => {
    const lessonId = lesson.maBaiHoc;
    const localPreviewUrl = URL.createObjectURL(file);
    localVideoPreviewUrlsRef.current.push(localPreviewUrl);
    setLocalVideoPreviews((prev) => {
      const previousUrl = prev[lessonId];
      if (previousUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(previousUrl);
      }
      return { ...prev, [lessonId]: localPreviewUrl };
    });
    await saveMedia(`media:vod-fallback:${lessonId}`, file)
      .then(() => {
        setVodFallbackAvailable((prev) => ({ ...prev, [lessonId]: true }));
      })
      .catch(() => {});

    setVodErrors((prev) => ({ ...prev, [lessonId]: "" }));
    setVodProgress((prev) => ({ ...prev, [lessonId]: 0 }));
    setVodStatuses((prev) => ({ ...prev, [lessonId]: "UPLOADING" }));

    const probedDuration = await probeVideoDurationSeconds(file);
    const effectiveDuration =
      probedDuration ?? (lesson.thoiLuongGiay ?? undefined);

    if (probedDuration !== undefined && probedDuration !== lesson.thoiLuongGiay) {
      setEditingLessonDrafts((prev) => {
        const current = prev[lessonId] ?? {
          tenBaiHoc: lesson.tenBaiHoc,
          loaiBaiHoc: lesson.loaiBaiHoc,
          thoiLuongGiay: String(probedDuration),
          duongDanNoiDung: lesson.duongDanNoiDung ?? "",
          noiDungVanBan: lesson.noiDungVanBan ?? "",
        };
        return {
          ...prev,
          [lessonId]: {
            ...current,
            thoiLuongGiay: String(probedDuration),
          },
        };
      });
      updateLessonApi(lessonId, { thoiLuongGiay: probedDuration })
        .then((updated) => {
          if (!updated || typeof updated !== "object") return;
          setSections((prev) =>
            prev.map((sec) =>
              sec.maChuongHoc === sectionId
                ? {
                    ...sec,
                    lessons: sec.lessons.map((l) =>
                      l.maBaiHoc === lessonId ? { ...l, ...updated } : l,
                    ),
                  }
                : sec,
            ),
          );
        })
        .catch(() => {});
    }

    try {
      await uploadAndProcessLessonVideo({
        lessonId,
        file,
        durationSeconds: effectiveDuration,
        onStatusChange: (status) =>
          setVodStatuses((prev) => ({ ...prev, [lessonId]: status })),
        onProgress: (percent) =>
          setVodProgress((prev) => ({ ...prev, [lessonId]: percent })),
      });
      setVodStatuses((prev) => ({ ...prev, [lessonId]: "PROCESSING" }));
      setToast("Đã tải video lên Cloudflare R2 và đưa vào hàng đợi nén HLS.");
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

  const resolveFallbackPreviewUrl = async (
    lesson: BackendLesson,
  ): Promise<string | null> => {
    const inMemoryUrl = localVideoPreviews[lesson.maBaiHoc];
    if (inMemoryUrl) return inMemoryUrl;
    try {
      const blob = await getMediaBlob(`media:vod-fallback:${lesson.maBaiHoc}`);
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        localVideoPreviewUrlsRef.current.push(objectUrl);
        setLocalVideoPreviews((prev) => ({
          ...prev,
          [lesson.maBaiHoc]: objectUrl,
        }));
        return objectUrl;
      }
    } catch {
      // Bỏ qua lỗi đọc IndexedDB
    }
    if (
      lesson.duongDanNoiDung &&
      (lesson.duongDanNoiDung.startsWith("http://") ||
        lesson.duongDanNoiDung.startsWith("https://"))
    ) {
      return lesson.duongDanNoiDung;
    }
    return null;
  };

  const handlePreviewLessonHls = async (lesson: BackendLesson) => {
    setActionError("");
    try {
      const pb = await getLessonPlayback(lesson.maBaiHoc);
      setVodStatuses((prev) => ({
        ...prev,
        [lesson.maBaiHoc]: pb.videoStatus,
      }));
      if (pb.videoStatus === "READY" && pb.manifestUrl) {
        setPreviewPlayback({
          title: lesson.tenBaiHoc,
          url: resolvePlaybackManifestUrl(pb.manifestUrl),
        });
        return;
      }
      const fallbackUrl = await resolveFallbackPreviewUrl(lesson);
      if (fallbackUrl) {
        setPreviewPlayback({
          title: `${lesson.tenBaiHoc} (Xem trước, HLS: ${pb.videoStatus})`,
          url: fallbackUrl,
        });
        return;
      }
      setToast(
        `Video đang ở trạng thái ${pb.videoStatus}. Nếu mới tải lên, vui lòng đợi nén HLS hoặc chọn lại file MP4.`,
      );
    } catch (err) {
      const fallbackUrl = await resolveFallbackPreviewUrl(lesson);
      if (fallbackUrl) {
        setPreviewPlayback({
          title: `${lesson.tenBaiHoc} (Xem trước cục bộ)`,
          url: fallbackUrl,
        });
        return;
      }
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
              placeholder={`Ví dụ: Chương ${sections.length + 1}: Kiến thức trọng tâm (để trống để tự đặt tên)`}
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleCreateSection(newSectionTitle, "top");
                }
              }}
            />
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              disabled={isCreatingSection}
              onClick={() => void handleCreateSection(newSectionTitle, "top")}
              sx={{ textTransform: "none", whiteSpace: "nowrap" }}
            >
              {isCreatingSection ? "Đang thêm..." : "Thêm chương"}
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
                      const editDraft = getLessonEditDraft(lesson);
                      const status =
                        vodStatuses[lesson.maBaiHoc] ??
                        lesson.trangThaiVideo ??
                        undefined;
                      const progress = vodProgress[lesson.maBaiHoc];
                      const vodErr = vodErrors[lesson.maBaiHoc];
                      const hasExistingVideo = Boolean(
                        status === "READY" ||
                          status === "PROCESSING" ||
                          lesson.duongDanHLS ||
                          lesson.khoaVideoGoc ||
                          localVideoPreviews[lesson.maBaiHoc],
                      );
                      const isLessonDirty =
                        editDraft.tenBaiHoc.trim() !== lesson.tenBaiHoc ||
                        editDraft.loaiBaiHoc !== lesson.loaiBaiHoc ||
                        Number(editDraft.thoiLuongGiay || 0) !==
                          (lesson.thoiLuongGiay ?? 0) ||
                        (editDraft.loaiBaiHoc === "TaiLieu" &&
                          editDraft.duongDanNoiDung.trim() !==
                            (lesson.duongDanNoiDung ?? "")) ||
                        (editDraft.loaiBaiHoc === "VanBan" &&
                          editDraft.noiDungVanBan.trim() !==
                            (lesson.noiDungVanBan ?? ""));

                      return (
                        <Paper
                          key={lesson.maBaiHoc}
                          variant="outlined"
                          sx={{ p: 2, bgcolor: "#fff" }}
                        >
                          <Stack spacing={1.5}>
                            <Stack
                              direction="row"
                              spacing={1}
                              useFlexGap
                              sx={{ alignItems: "center", flexWrap: "wrap" }}
                            >
                              <Typography
                                variant="caption"
                                sx={{ fontWeight: 700, color: "text.secondary" }}
                              >
                                Bài #{lesson.maBaiHoc} · Thứ tự {lesson.thuTu}
                              </Typography>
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
                              {isLessonDirty && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color="primary"
                                  label="Chưa lưu thay đổi"
                                />
                              )}
                            </Stack>

                            <Stack
                              direction={{ xs: "column", md: "row" }}
                              spacing={1.25}
                              sx={{ alignItems: { md: "center" } }}
                            >
                              <TextField
                                size="small"
                                fullWidth
                                label="Tên bài học"
                                value={editDraft.tenBaiHoc}
                                onChange={(e) =>
                                  setEditingLessonDrafts((prev) => ({
                                    ...prev,
                                    [lesson.maBaiHoc]: {
                                      ...editDraft,
                                      tenBaiHoc: e.target.value,
                                    },
                                  }))
                                }
                              />
                              <FormControl size="small" sx={{ minWidth: 120 }}>
                                <InputLabel>Loại</InputLabel>
                                <Select
                                  label="Loại"
                                  value={editDraft.loaiBaiHoc}
                                  onChange={(e) =>
                                    setEditingLessonDrafts((prev) => ({
                                      ...prev,
                                      [lesson.maBaiHoc]: {
                                        ...editDraft,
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
                                sx={{ width: { xs: "100%", md: 150 } }}
                                value={editDraft.thoiLuongGiay}
                                onChange={(e) =>
                                  setEditingLessonDrafts((prev) => ({
                                    ...prev,
                                    [lesson.maBaiHoc]: {
                                      ...editDraft,
                                      thoiLuongGiay: e.target.value,
                                    },
                                  }))
                                }
                              />
                              <Button
                                size="small"
                                variant={isLessonDirty ? "contained" : "outlined"}
                                startIcon={<SaveIcon fontSize="small" />}
                                disabled={savingLessonId === lesson.maBaiHoc}
                                onClick={() =>
                                  void handleSaveLesson(
                                    section.maChuongHoc,
                                    lesson,
                                  )
                                }
                                sx={{ textTransform: "none", whiteSpace: "nowrap" }}
                              >
                                {savingLessonId === lesson.maBaiHoc
                                  ? "Đang lưu..."
                                  : "Lưu bài học"}
                              </Button>
                            </Stack>

                            {editDraft.loaiBaiHoc === "VanBan" && (
                              <TextField
                                size="small"
                                fullWidth
                                multiline
                                rows={2}
                                label="Nội dung văn bản bài học"
                                value={editDraft.noiDungVanBan}
                                onChange={(e) =>
                                  setEditingLessonDrafts((prev) => ({
                                    ...prev,
                                    [lesson.maBaiHoc]: {
                                      ...editDraft,
                                      noiDungVanBan: e.target.value,
                                    },
                                  }))
                                }
                              />
                            )}

                            {editDraft.loaiBaiHoc === "TaiLieu" && (
                              <TextField
                                size="small"
                                fullWidth
                                label="Đường dẫn tài liệu"
                                value={editDraft.duongDanNoiDung}
                                onChange={(e) =>
                                  setEditingLessonDrafts((prev) => ({
                                    ...prev,
                                    [lesson.maBaiHoc]: {
                                      ...editDraft,
                                      duongDanNoiDung: e.target.value,
                                    },
                                  }))
                                }
                              />
                            )}

                            <Stack
                              direction="row"
                              spacing={1}
                              useFlexGap
                              sx={{
                                alignItems: "center",
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                              }}
                            >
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

                                {editDraft.loaiBaiHoc === "Video" && (
                                  <>
                                    <Button
                                      component="label"
                                      size="small"
                                      variant="outlined"
                                      startIcon={<CloudUploadIcon />}
                                      sx={{ textTransform: "none" }}
                                    >
                                      {hasExistingVideo
                                        ? "Đổi video MP4"
                                        : "Upload MP4 lên R2"}
                                      <input
                                        type="file"
                                        hidden
                                        accept="video/mp4,video/*"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) {
                                            void handleUploadLessonVideo(
                                              section.maChuongHoc,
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
                                      {status === "READY"
                                        ? "Phát HLS"
                                        : "Xem video"}
                                    </Button>
                                    {status !== "READY" && (
                                      <Tooltip title="Kiểm tra lại trạng thái xử lý HLS trên máy chủ">
                                        <IconButton
                                          size="small"
                                          onClick={() => {
                                            getLessonPlayback(lesson.maBaiHoc)
                                              .then((pb) => {
                                                setVodStatuses((prev) => ({
                                                  ...prev,
                                                  [lesson.maBaiHoc]:
                                                    pb.videoStatus,
                                                }));
                                                setToast(
                                                  pb.videoStatus === "READY"
                                                    ? `Video #${lesson.maBaiHoc} đã sẵn sàng phát HLS!`
                                                    : `Video #${lesson.maBaiHoc} đang ở trạng thái: ${pb.videoStatus}`,
                                                );
                                              })
                                              .catch((err) => {
                                                setToast(
                                                  getFriendlyApiErrorMessage(
                                                    err,
                                                    "Video chưa sẵn sàng trên máy chủ.",
                                                  ),
                                                );
                                              });
                                          }}
                                        >
                                          <RefreshIcon fontSize="small" />
                                        </IconButton>
                                      </Tooltip>
                                    )}
                                  </>
                                )}
                              </Stack>

                              <Stack direction="row" spacing={0.5}>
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
                          </Stack>

                          {status === "UPLOADING" &&
                            typeof progress === "number" && (
                              <LinearProgress
                                variant="determinate"
                                value={progress}
                                sx={{ mt: 1.5 }}
                              />
                            )}
                          {editDraft.loaiBaiHoc === "Video" &&
                            status &&
                            status !== "READY" &&
                            status !== "UPLOADING" && (
                              <Typography
                                variant="caption"
                                color={
                                  vodFallbackAvailable[lesson.maBaiHoc] ||
                                  localVideoPreviews[lesson.maBaiHoc]
                                    ? "text.secondary"
                                    : "warning.main"
                                }
                                sx={{ display: "block", mt: 1 }}
                              >
                                {vodFallbackAvailable[lesson.maBaiHoc] ||
                                localVideoPreviews[lesson.maBaiHoc]
                                  ? `Máy chủ đang xử lý HLS (${status}) — bạn vẫn có thể bấm "Xem video" để xem ngay bản đã tải từ trình duyệt này.`
                                  : `Video đang ở trạng thái ${status} trên máy chủ và chưa có bản dự phòng trên trình duyệt này. Nếu bấm xem báo "Video chưa sẵn sàng", hãy bấm "Đổi video MP4" để tải lại.`}
                              </Typography>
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

                        {lessonDraft.loaiBaiHoc === "Video" && (
                          <Stack
                            direction={{ xs: "column", sm: "row" }}
                            spacing={1.5}
                            sx={{ alignItems: { sm: "center" } }}
                          >
                            <Button
                              component="label"
                              size="small"
                              variant="outlined"
                              startIcon={<CloudUploadIcon />}
                              sx={{ textTransform: "none", alignSelf: "flex-start" }}
                            >
                              {lessonDraft.videoFile
                                ? "Đổi video MP4"
                                : "Chọn video từ máy"}
                              <input
                                type="file"
                                hidden
                                accept="video/mp4,video/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    handleSelectNewLessonVideo(
                                      section.maChuongHoc,
                                      file,
                                    );
                                  }
                                  e.target.value = "";
                                }}
                              />
                            </Button>
                            {lessonDraft.videoFile && (
                              <Chip
                                size="small"
                                label={lessonDraft.videoFile.name}
                                onDelete={() =>
                                  setNewLessonForms((prev) => ({
                                    ...prev,
                                    [section.maChuongHoc]: {
                                      ...lessonDraft,
                                      videoFile: null,
                                    },
                                  }))
                                }
                              />
                            )}
                          </Stack>
                        )}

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
                            disabled={
                              creatingLessonSectionId === section.maChuongHoc
                            }
                            onClick={() =>
                              void handleAddLesson(section.maChuongHoc)
                            }
                            sx={{ textTransform: "none", fontWeight: 700 }}
                          >
                            {creatingLessonSectionId === section.maChuongHoc
                              ? "Đang tạo..."
                              : lessonDraft.videoFile
                                ? "Tạo bài học & Upload video"
                                : "Tạo bài học"}
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  </Stack>
                </Paper>
              );
            })}

            <Paper
              variant="outlined"
              sx={{ p: 2, borderStyle: "dashed", bgcolor: "#f7f9fa" }}
            >
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                  size="small"
                  fullWidth
                  label={`Tên chương ${sections.length + 1}`}
                  placeholder={`Nhập tên chương mới (mặc định: Chương ${sections.length + 1})`}
                  value={bottomSectionTitle}
                  onChange={(e) => setBottomSectionTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleCreateSection(bottomSectionTitle, "bottom");
                    }
                  }}
                />
                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  disabled={isCreatingSection}
                  onClick={() =>
                    void handleCreateSection(bottomSectionTitle, "bottom")
                  }
                  sx={{ textTransform: "none", whiteSpace: "nowrap", fontWeight: 700 }}
                >
                  {isCreatingSection ? "Đang thêm..." : "Thêm chương mới"}
                </Button>
              </Stack>
            </Paper>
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
          Xem trước video: {previewPlayback?.title}
        </DialogTitle>
        <DialogContent>
          {previewPlayback && (
            <Box
              sx={{
                width: "100%",
                aspectRatio: "16 / 9",
                minHeight: 300,
                bgcolor: "#000",
                borderRadius: 1,
                overflow: "hidden",
              }}
            >
              <HlsVideoPlayer
                key={previewPlayback.url}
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
