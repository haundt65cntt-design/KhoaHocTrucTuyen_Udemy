"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Rating,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import HlsVideoPlayer from "../../../components/hls-video-player";
import { useLanguage } from "../../../i18n/language-provider";
import { getCourseLessons } from "../../../lib/course-lessons";
import { getMediaBlob } from "../../../lib/media-store";
import {
  getCoursePurchaseStatus,
  saveCourseProgress,
  type CourseProgress,
} from "../../../lib/student-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { canAccessFullCourseContent } from "../../../lib/use-catalog-courses";
import { useStudentStore } from "../../../lib/use-student-store";
import type { Course, CourseDetails } from "../../../lib/course-catalog";
import { ApiRequestError, getFriendlyApiErrorMessage } from "../../../services/api";
import { getMyOrdersApi } from "../../../services/payments-api";
import {
  createCourseReviewApi,
  deleteReviewApi,
  getCourseReviewsApi,
  updateReviewApi,
  type BackendCourseReview,
} from "../../../services/reviews-api";
import {
  getLessonPlayback,
  resolvePlaybackManifestUrl,
  saveLessonProgress,
  type PlaybackResponse,
} from "../../../services/vod-api";
import styles from "./learning.module.css";

type VideoSource =
  | { type: "file"; src: string }
  | { type: "embed"; src: string };

function getVideoSource(value: string): VideoSource {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Vui lòng nhập một URL video hợp lệ.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("URL video phải bắt đầu bằng http:// hoặc https://.");
  }
  if (url.username || url.password) {
    throw new Error("URL video không được chứa thông tin đăng nhập.");
  }

  const hostname = url.hostname.toLowerCase();
  if (
    hostname === "youtu.be" ||
    hostname === "youtube.com" ||
    hostname.endsWith(".youtube.com") ||
    hostname === "youtube-nocookie.com" ||
    hostname.endsWith(".youtube-nocookie.com")
  ) {
    const videoId =
      hostname === "youtu.be"
        ? url.pathname.split("/").filter(Boolean)[0]
        : url.searchParams.get("v") ??
          url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
    if (!videoId || !/^[\w-]{11}$/.test(videoId)) {
      throw new Error("Không tìm thấy mã video hợp lệ trong link YouTube.");
    }

    return {
      type: "embed",
      src: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
    };
  }

  if (hostname === "vimeo.com" || hostname.endsWith(".vimeo.com")) {
    const videoId = url.pathname.match(/(?:^|\/)(\d+)(?:\/|$)/)?.[1];
    if (!videoId) {
      throw new Error("Không tìm thấy mã video hợp lệ trong link Vimeo.");
    }

    const embedUrl = new URL(`https://player.vimeo.com/video/${videoId}`);
    const privateHash = url.searchParams.get("h");
    if (privateHash && /^[\w-]+$/.test(privateHash)) {
      embedUrl.searchParams.set("h", privateHash);
    }
    return { type: "embed", src: embedUrl.toString() };
  }

  return { type: "file", src: url.toString() };
}

export default function CourseLearning({
  course,
  details,
  resolvedMedia = {},
}: {
  course: Course;
  details: CourseDetails;
  resolvedMedia?: Record<string, string>;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const auth = useAuthSession();
  const courseTitle = course.customTitle ?? t(course.titleKey);
  const lessons = useMemo(
    () => getCourseLessons(course.id, details),
    [course.id, details],
  );
  const { store, error: loadError } = useStudentStore();
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [activeVideoSources, setActiveVideoSources] = useState<
    Record<string, VideoSource>
  >({});
  const [videoError, setVideoError] = useState("");
  const [actionError, setActionError] = useState("");
  const [vodState, setVodState] = useState<{
    lessonId: string;
    loading: boolean;
    playback: PlaybackResponse | null;
    error: string;
  }>({
    lessonId: "",
    loading: false,
    playback: null,
    error: "",
  });
  const [vodReloadNonce, setVodReloadNonce] = useState(0);
  const [vodFallbackState, setVodFallbackState] = useState<{
    lessonId: string;
    url: string;
  }>({ lessonId: "", url: "" });

  const [isBackendEnrolled, setIsBackendEnrolled] = useState(false);
  const [checkingEnrollment, setCheckingEnrollment] = useState(false);

  const progress = store?.progress.find((item) => item.courseId === course.id);
  const completedLessonIds = useMemo(
    () => progress?.completedLessonIds ?? [],
    [progress?.completedLessonIds],
  );
  const existingCompletedAt = progress?.completedAt;
  const purchaseStatus = getCoursePurchaseStatus(store, course.id);
  const isEnrolled = purchaseStatus === "approved" || isBackendEnrolled;

  useEffect(() => {
    if (auth.status !== "signed-in" || purchaseStatus === "approved") {
      return;
    }
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setCheckingEnrollment(true);
      getMyOrdersApi(1, 50, "DaThanhToan")
        .then((res) => {
          if (cancelled) return;
          const enrolled = (res.items ?? []).some(
            (order) =>
              order.trangThai === "DaThanhToan" &&
              order.chiTietDonHang?.some((item) => item.maKhoaHoc === course.id),
          );
          if (enrolled) {
            setIsBackendEnrolled(true);
          }
        })
        .catch(() => {
          // Bỏ qua nếu chưa lấy được đơn hàng
        })
        .finally(() => {
          if (!cancelled) setCheckingEnrollment(false);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [auth.status, course.id, purchaseStatus]);
  const isAuthorOrAdmin = canAccessFullCourseContent(auth.user, course);
  const hasFullLessonAccess = isEnrolled || isAuthorOrAdmin;
  const isInstructorPreviewMode = isAuthorOrAdmin && !isEnrolled;

  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [myCourseReview, setMyCourseReview] =
    useState<BackendCourseReview | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState("");

  useEffect(() => {
    if (auth.status !== "signed-in" || !auth.user) return;
    let active = true;
    const currentUserId = auth.user.id;
    getCourseReviewsApi(course.id)
      .then((list) => {
        if (!active) return;
        const found =
          list.find((item) => item.maNguoiDung === currentUserId) ?? null;
        setMyCourseReview(found);
        if (found) {
          setReviewRating(found.soSao);
          setReviewComment(found.binhLuan ?? "");
        }
      })
      .catch(() => {
        // Bỏ qua nếu chưa tải được danh sách đánh giá
      });
    return () => {
      active = false;
    };
  }, [auth.status, auth.user, course.id]);

  const handleOpenReviewDialog = () => {
    setReviewError("");
    setReviewSuccess("");
    if (myCourseReview) {
      setReviewRating(myCourseReview.soSao);
      setReviewComment(myCourseReview.binhLuan ?? "");
    } else {
      setReviewRating(5);
      setReviewComment("");
    }
    setReviewDialogOpen(true);
  };

  const handleSaveLearningReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth.user) return;
    if (!Number.isInteger(reviewRating) || reviewRating < 1 || reviewRating > 5) {
      setReviewError("Vui lòng chọn số sao từ 1 đến 5.");
      return;
    }
    const trimmed = reviewComment.trim();
    if (trimmed.length > 1000) {
      setReviewError("Bình luận tối đa 1000 ký tự.");
      return;
    }
    setReviewSubmitting(true);
    setReviewError("");
    setReviewSuccess("");
    try {
      const saved = myCourseReview
        ? await updateReviewApi(myCourseReview.maDanhGia, {
            soSao: reviewRating,
            binhLuan: trimmed,
          })
        : await createCourseReviewApi(course.id, {
            soSao: reviewRating,
            binhLuan: trimmed || undefined,
          });
      setMyCourseReview(saved);
      setReviewSuccess(
        myCourseReview
          ? "Đã cập nhật đánh giá khóa học."
          : "Đã gửi đánh giá khóa học thành công.",
      );
      setReviewDialogOpen(false);
    } catch (err) {
      setReviewError(
        getFriendlyApiErrorMessage(err, "Không thể lưu đánh giá khóa học."),
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleDeleteLearningReview = async () => {
    if (!myCourseReview) return;
    if (!window.confirm("Bạn có chắc muốn xóa đánh giá của mình không?")) {
      return;
    }
    setReviewSubmitting(true);
    setReviewError("");
    setReviewSuccess("");
    try {
      await deleteReviewApi(myCourseReview.maDanhGia);
      setMyCourseReview(null);
      setReviewRating(5);
      setReviewComment("");
      setReviewSuccess("Đã xóa đánh giá khóa học.");
      setReviewDialogOpen(false);
    } catch (err) {
      setReviewError(
        getFriendlyApiErrorMessage(err, "Không thể xóa đánh giá khóa học."),
      );
    } finally {
      setReviewSubmitting(false);
    }
  };
  const hasPreviewLesson = lessons.some((lesson) => lesson.isPreview);
  const defaultLessonId = hasFullLessonAccess
    ? progress?.activeLessonId &&
      lessons.some((lesson) => lesson.id === progress.activeLessonId)
      ? progress.activeLessonId
      : lessons[0]?.id ?? ""
    : lessons.find((lesson) => lesson.isPreview)?.id ?? lessons[0]?.id ?? "";
  const activeLessonId = selectedLessonId ?? defaultLessonId;
  const activeLesson =
    lessons.find((lesson) => lesson.id === activeLessonId) ?? lessons[0];
  const canWatchActiveLesson = Boolean(
    hasFullLessonAccess || activeLesson?.isPreview,
  );
  const activeVodLessonId =
    canWatchActiveLesson && activeLesson?.vodLessonId
      ? String(activeLesson.vodLessonId)
      : "";
  const lessonVideoUrl = canWatchActiveLesson ? activeLesson?.videoUrl : undefined;
  const savedVideoUrl = lessonVideoUrl?.startsWith("media:")
    ? resolvedMedia[lessonVideoUrl]
    : lessonVideoUrl?.startsWith("/")
      ? resolvePlaybackManifestUrl(lessonVideoUrl)
      : lessonVideoUrl?.startsWith("http://") ||
          lessonVideoUrl?.startsWith("https://")
        ? lessonVideoUrl
        : undefined;
  const activeVodPlayback =
    activeVodLessonId && vodState.lessonId === activeVodLessonId
      ? vodState.playback
      : null;
  const vodManifestSrc =
    activeVodPlayback?.videoStatus === "READY" && activeVodPlayback.manifestUrl
      ? resolvePlaybackManifestUrl(activeVodPlayback.manifestUrl)
      : undefined;
  const vodFallbackSrc =
    activeVodLessonId && vodFallbackState.lessonId === activeVodLessonId
      ? vodFallbackState.url
      : "";
  const isVodUnsettledOrFailed = Boolean(
    activeVodLessonId &&
      vodState.lessonId === activeVodLessonId &&
      (vodState.error ||
        (activeVodPlayback && activeVodPlayback.videoStatus !== "READY")),
  );
  const isSavedUrlBackendHls = Boolean(
    lessonVideoUrl && lessonVideoUrl.includes("/vod/lessons/"),
  );
  const usableSavedVideoUrl =
    isVodUnsettledOrFailed && isSavedUrlBackendHls ? undefined : savedVideoUrl;
  const activeVideoSource =
    canWatchActiveLesson && activeLesson
      ? activeVideoSources[activeLesson.id] ??
        (vodManifestSrc
          ? { type: "file" as const, src: vodManifestSrc }
          : vodFallbackSrc &&
              (isVodUnsettledOrFailed ||
                !usableSavedVideoUrl ||
                isSavedUrlBackendHls)
            ? { type: "file" as const, src: vodFallbackSrc }
            : usableSavedVideoUrl
              ? { type: "file" as const, src: usableSavedVideoUrl }
              : undefined)
      : undefined;
  const completedCount = lessons.filter((lesson) =>
    completedLessonIds.includes(lesson.id),
  ).length;
  const percent =
    lessons.length === 0 ? 0 : Math.round((completedCount / lessons.length) * 100);

  useEffect(() => {
    if (!canWatchActiveLesson || !activeVodLessonId) {
      return;
    }

    let cancelled = false;
    let pollTimer: number | undefined;

    const loadPlayback = async () => {
      try {
        const playback = await getLessonPlayback(activeVodLessonId);
        if (cancelled) return;
        setVodState({
          lessonId: activeVodLessonId,
          loading: false,
          playback,
          error: "",
        });
        if (
          playback.videoStatus === "UPLOADING" ||
          playback.videoStatus === "PROCESSING"
        ) {
          pollTimer = window.setTimeout(() => {
            void loadPlayback();
          }, 5000);
        }
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof ApiRequestError &&
          (err.status === 401 || err.status === 403)
            ? "Bạn chưa có quyền xem video này trên máy chủ (cần đăng nhập và hoàn tất ghi danh khóa học)."
            : err instanceof Error
              ? err.message
              : "Không thể tải thông tin phát video từ máy chủ.";
        setVodState({
          lessonId: activeVodLessonId,
          loading: false,
          playback: null,
          error: message,
        });
      }
    };

    void loadPlayback();

    return () => {
      cancelled = true;
      if (pollTimer !== undefined) {
        window.clearTimeout(pollTimer);
      }
    };
  }, [activeVodLessonId, canWatchActiveLesson, vodReloadNonce]);

  useEffect(() => {
    if (!canWatchActiveLesson || !activeVodLessonId) {
      return;
    }

    let disposed = false;
    let createdUrl = "";

    getMediaBlob(`media:vod-fallback:${activeVodLessonId}`)
      .then((blob) => {
        if (!blob) return;
        const objectUrl = URL.createObjectURL(blob);
        if (disposed) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        createdUrl = objectUrl;
        setVodFallbackState({
          lessonId: activeVodLessonId,
          url: objectUrl,
        });
      })
      .catch(() => {});

    return () => {
      disposed = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [activeVodLessonId, canWatchActiveLesson]);

  const updateProgress = useCallback(
    (nextProgress: CourseProgress) => {
      try {
        saveCourseProgress(nextProgress);
        setActionError("");
      } catch (saveError) {
        setActionError(
          saveError instanceof Error
            ? saveError.message
            : "Không thể lưu tiến độ. Vui lòng thử lại.",
        );
      }
    },
    [],
  );

  const shouldTrackVodProgress = Boolean(
    activeVodLessonId && isEnrolled && !isAuthorOrAdmin,
  );

  useEffect(() => {
    if (
      !shouldTrackVodProgress ||
      !activeLesson ||
      vodState.lessonId !== activeVodLessonId ||
      !vodState.playback?.completed ||
      completedLessonIds.includes(activeLesson.id)
    ) {
      return;
    }
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const nextCompletedLessonIds = [...completedLessonIds, activeLesson.id];
      const isCourseComplete =
        lessons.length > 0 &&
        lessons.every((lesson) => nextCompletedLessonIds.includes(lesson.id));
      updateProgress({
        courseId: course.id,
        completedLessonIds: nextCompletedLessonIds,
        activeLessonId: activeLesson.id,
        ...(isCourseComplete
          ? { completedAt: existingCompletedAt ?? new Date().toISOString() }
          : {}),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [
    activeLesson,
    activeVodLessonId,
    completedLessonIds,
    course.id,
    existingCompletedAt,
    lessons,
    shouldTrackVodProgress,
    updateProgress,
    vodState.lessonId,
    vodState.playback?.completed,
  ]);

  const handleVodProgress = useCallback(
    (
      currentTime: number,
      duration: number,
      options?: { keepalive?: boolean },
    ) => {
      if (!shouldTrackVodProgress || !activeVodLessonId) return;
      void saveLessonProgress(activeVodLessonId, {
        currentTime,
        duration,
        keepalive: options?.keepalive,
      })
        .then((res) => {
          const isDone = Boolean(res?.isCompleted ?? res?.completed);
          if (
            isDone &&
            activeLesson &&
            !completedLessonIds.includes(activeLesson.id)
          ) {
            const nextCompletedLessonIds = [
              ...completedLessonIds,
              activeLesson.id,
            ];
            const isCourseComplete =
              lessons.length > 0 &&
              lessons.every((lesson) =>
                nextCompletedLessonIds.includes(lesson.id),
              );
            updateProgress({
              courseId: course.id,
              completedLessonIds: nextCompletedLessonIds,
              activeLessonId: activeLesson.id,
              ...(isCourseComplete
                ? { completedAt: existingCompletedAt ?? new Date().toISOString() }
                : {}),
            });
          }
        })
        .catch(() => {});
    },
    [
      activeLesson,
      activeVodLessonId,
      completedLessonIds,
      course.id,
      existingCompletedAt,
      lessons,
      shouldTrackVodProgress,
      updateProgress,
    ],
  );

  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setVideoError("");
    if (!isEnrolled) {
      return;
    }
    updateProgress({
      courseId: course.id,
      completedLessonIds,
      activeLessonId: lessonId,
    });
  };

  const playVideo = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeLesson) {
      return;
    }

    const videoUrl = videoUrls[activeLesson.id]?.trim() ?? "";
    try {
      const source = getVideoSource(videoUrl);
      setActiveVideoSources((current) => ({
        ...current,
        [activeLesson.id]: source,
      }));
      setVideoError("");
    } catch (error) {
      setVideoError(
        error instanceof Error ? error.message : "URL video không hợp lệ.",
      );
    }
  };

  const markComplete = () => {
    if (!activeLesson || completedLessonIds.includes(activeLesson.id)) {
      return;
    }
    const nextCompletedLessonIds = [...completedLessonIds, activeLesson.id];
    const isCourseComplete =
      lessons.length > 0 &&
      lessons.every((lesson) => nextCompletedLessonIds.includes(lesson.id));
    updateProgress({
      courseId: course.id,
      completedLessonIds: nextCompletedLessonIds,
      activeLessonId: activeLesson.id,
      ...(isCourseComplete
        ? { completedAt: existingCompletedAt ?? new Date().toISOString() }
        : {}),
    });
    if (isCourseComplete) {
      router.push(`/certificates/${course.id}`);
    }
  };

  if ((!store && !loadError) || checkingEnrollment) {
    return <p className={styles.status} role="status">Đang tải bài học...</p>;
  }

  if (loadError && !store) {
    return <p className={styles.error} role="alert">{loadError}</p>;
  }

  if (!hasFullLessonAccess && !hasPreviewLesson) {
    return (
      <section className={styles.locked}>
        <h2>Khóa học này chưa có trong tài khoản của bạn</h2>
        <p>
          Thêm khóa học vào giỏ hàng và hoàn tất thanh toán để bắt đầu học.
        </p>
        <Link className={styles.primaryLink} href={`/courses/${course.id}`}>
          Xem khóa học
        </Link>
      </section>
    );
  }

  return (
    <div className={styles.layout}>
      <section className={styles.lessonPanel}>
        <Link
          className={styles.backLink}
          href={
            isAuthorOrAdmin && !isEnrolled
              ? `/instructor/courses/${course.id}/edit`
              : "/my-courses"
          }
        >
          {isAuthorOrAdmin && !isEnrolled
            ? "← Quay lại chỉnh sửa khóa học"
            : "← Khóa học của tôi"}
        </Link>
        <p className={styles.courseTitle}>{courseTitle}</p>
        {isInstructorPreviewMode ? (
          <p className={styles.progressText} style={{ color: "#5624d0", fontWeight: 600 }}>
            Chế độ xem trước của Giảng viên / Admin (không tạo hoặc cập nhật tiến độ học)
          </p>
        ) : (
          <>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-label="Tiến độ hoàn thành khóa học"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <p className={styles.progressText}>
              Đã hoàn thành {completedCount} / {lessons.length} bài · {percent}%
            </p>
            {auth.status === "signed-in" && auth.user?.role === "HocVien" && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 8, marginBottom: 8 }}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<StarRoundedIcon sx={{ color: "#b4690e" }} />}
                  onClick={handleOpenReviewDialog}
                  sx={{ textTransform: "none", fontWeight: 700 }}
                >
                  {myCourseReview
                    ? `Sửa đánh giá của bạn (${myCourseReview.soSao}/5 ★)`
                    : "Đánh giá khóa học"}
                </Button>
                {percent === 100 && isEnrolled && (
                  <Link
                    href={`/certificates/${course.id}`}
                    className={styles.primaryLink}
                    style={{ padding: "6px 14px", fontSize: 13 }}
                  >
                    Nhận chứng chỉ
                  </Link>
                )}
                {reviewSuccess && (
                  <Typography variant="caption" color="success.main" sx={{ fontWeight: 600 }}>
                    {reviewSuccess}
                  </Typography>
                )}
              </div>
            )}
          </>
        )}

        {activeLesson ? (
          <>
            <div className={styles.player}>
              {!canWatchActiveLesson ? (
                <div className={styles.playerPlaceholder}>
                  <p>Cần mua khóa học để xem video này</p>
                  <span>
                    Bài học này không bật xem trước. Hãy mua khóa học để mở khóa video.
                  </span>
                  <Link
                    className={styles.primaryLink}
                    href={`/courses/${course.id}`}
                    style={{ marginTop: "12px" }}
                  >
                    Mua khóa học
                  </Link>
                </div>
              ) : activeVideoSource?.type === "file" ? (
                <HlsVideoPlayer
                  key={activeVideoSource.src}
                  className={styles.video}
                  src={resolvePlaybackManifestUrl(activeVideoSource.src)}
                  poster={
                    course.image.startsWith("media:")
                      ? resolvedMedia[course.image] ?? undefined
                      : course.image
                  }
                  initialPositionSec={
                    shouldTrackVodProgress
                      ? activeVodPlayback?.lastPositionSec ?? 0
                      : 0
                  }
                  ariaLabel={`Video bài học: ${activeLesson.title}`}
                  onProgress={
                    shouldTrackVodProgress ? handleVodProgress : undefined
                  }
                  onEnded={
                    isEnrolled && !isAuthorOrAdmin ? markComplete : undefined
                  }
                  onError={(message) => setVideoError(message)}
                />
              ) : activeVideoSource?.type === "embed" ? (
                <iframe
                  key={activeVideoSource.src}
                  className={styles.video}
                  src={activeVideoSource.src}
                  title={`Video bài học: ${activeLesson.title}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                />
              ) : activeVodLessonId &&
                vodState.lessonId === activeVodLessonId &&
                vodState.error ? (
                <div className={styles.playerPlaceholder}>
                  <p>Không thể phát video bài học</p>
                  <span>
                    {vodState.error.toLowerCase().includes("chưa sẵn sàng") &&
                    isAuthorOrAdmin
                      ? "Video này đang chờ máy chủ nén HLS và chưa có bản xem trước cục bộ trên trình duyệt. Vào Chỉnh sửa khóa học → bấm \"Đổi video MP4\" để tải lại nếu cần xem ngay."
                      : vodState.error}
                  </span>
                  <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                    <button
                      type="button"
                      onClick={() => setVodReloadNonce((n) => n + 1)}
                      style={{
                        padding: "6px 14px",
                        cursor: "pointer",
                      }}
                    >
                      Thử lại
                    </button>
                    {isAuthorOrAdmin && (
                      <Link
                        className={styles.primaryLink}
                        href={`/instructor/courses/${course.id}/edit`}
                      >
                        Mở trang chỉnh sửa
                      </Link>
                    )}
                  </div>
                </div>
              ) : activeVodLessonId &&
                activeVodPlayback &&
                activeVodPlayback.videoStatus !== "READY" ? (
                <div className={styles.playerPlaceholder}>
                  <p>
                    {activeVodPlayback.videoStatus === "FAILED"
                      ? "Xử lý video thất bại"
                      : "Video đang được xử lý HLS"}
                  </p>
                  <span>
                    {activeVodPlayback.videoStatus === "FAILED"
                      ? "Vui lòng liên hệ giảng viên để tải lại video."
                      : `Trạng thái hiện tại: ${activeVodPlayback.videoStatus}. Hệ thống sẽ tự kiểm tra lại...`}
                  </span>
                </div>
              ) : lessonVideoUrl?.startsWith("media:") ? (
                <div className={styles.playerPlaceholder}>
                  <p>Không tải được video đã lưu trên trình duyệt</p>
                  <span>
                    Video chỉ lưu trong IndexedDB của trình duyệt đã tạo khóa học. Nếu bạn đổi trình duyệt hoặc xóa dữ liệu web, vui lòng tải lại video.
                  </span>
                </div>
              ) : (
                <div className={styles.playerPlaceholder}>
                  <p>Chưa có video cho bài học này</p>
                  <span>Dán URL MP4, HLS (.m3u8), YouTube hoặc Vimeo để bắt đầu xem.</span>
                </div>
              )}
            </div>

            {canWatchActiveLesson && (
              <form className={styles.videoForm} onSubmit={playVideo}>
                <label htmlFor="lesson-video-url">URL video bài học</label>
                <div className={styles.videoFormRow}>
                  <input
                    id="lesson-video-url"
                    type="url"
                    value={videoUrls[activeLesson.id] ?? ""}
                    onChange={(event) => {
                      setVideoUrls((current) => ({
                        ...current,
                        [activeLesson.id]: event.target.value,
                      }));
                      setVideoError("");
                    }}
                    placeholder="https://... (MP4, YouTube hoặc Vimeo)"
                    required
                  />
                  <button type="submit">Phát video</button>
                </div>
                {videoError && (
                  <p className={styles.videoError} role="alert">
                    {videoError}
                  </p>
                )}
              </form>
            )}

            <div className={styles.lessonHeading}>
              <div>
                <p>{activeLesson.sectionTitle}</p>
                <h2>{activeLesson.title}</h2>
              </div>
            </div>

            <section className={styles.lessonNotes}>
              <h2>Nội dung bài học</h2>
              <p>
                Đây là nội dung minh họa cho giao diện học tập. Bài học đang chọn là
                “{activeLesson.title}”. Video bài học có thể phát từ URL MP4, YouTube
                hoặc Vimeo.
              </p>
              <h3>Mục tiêu khóa học</h3>
              <ul>
                {details.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}
              </ul>
            </section>
          </>
        ) : (
          <p>Khóa học này chưa có bài học.</p>
        )}
        {(loadError || actionError) && (
          <p className={styles.error} role="alert">{actionError || loadError}</p>
        )}
      </section>

      <aside className={styles.curriculum}>
        <h2>Nội dung khóa học</h2>
        {details.curriculum.map((section, sectionIndex) => {
          const sectionCompletedCount = section.lessons.filter((_, idx) =>
            completedLessonIds.includes(`${sectionIndex}-${idx}`),
          ).length;
          const sectionPercent =
            section.lessons.length === 0
              ? 0
              : Math.round(
                  (sectionCompletedCount / section.lessons.length) * 100,
                );
          return (
          <section className={styles.section} key={section.title}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <h3>{section.title}</h3>
              <span style={{ fontSize: 12, color: sectionPercent === 100 ? "#166534" : "#6a6f73", fontWeight: 600, whiteSpace: "nowrap" }}>
                {sectionCompletedCount}/{section.lessons.length} · {sectionPercent}%
              </span>
            </div>
            {section.lessons.map((title, lessonIndex) => {
              const lessonId = `${sectionIndex}-${lessonIndex}`;
              const lessonMeta = lessons.find((item) => item.id === lessonId);
              const isActive = activeLesson?.id === lessonId;
              const isComplete = completedLessonIds.includes(lessonId);
              const isPreviewLesson = Boolean(lessonMeta?.isPreview);

              return (
                <button
                  type="button"
                  className={`${styles.lessonButton}${isActive ? ` ${styles.activeLesson}` : ""}`}
                  key={lessonId}
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => selectLesson(lessonId)}
                >
                  <span className={styles.lessonStatus}>
                    {isComplete ? <CheckCircleRoundedIcon /> : `${lessonIndex + 1}`}
                  </span>
                  <span>
                    {title}
                    {!hasFullLessonAccess && (
                      <small style={{ display: "block", color: isPreviewLesson ? "#5624d0" : "#6a6f73" }}>
                        {isPreviewLesson ? "Xem trước miễn phí" : "Cần mua khóa học"}
                      </small>
                    )}
                  </span>
                </button>
              );
            })}
          </section>
          );
        })}
      </aside>

      <Dialog
        open={reviewDialogOpen}
        onClose={() => !reviewSubmitting && setReviewDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={(e) => void handleSaveLearningReview(e)}>
          <DialogTitle>
            {myCourseReview ? "Cập nhật đánh giá khóa học" : "Đánh giá khóa học"}
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              {reviewError && <Alert severity="error">{reviewError}</Alert>}
              <div>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  Chọn số sao (1 - 5)
                </Typography>
                <Rating
                  value={reviewRating}
                  onChange={(_, nextVal) => {
                    if (nextVal) setReviewRating(nextVal);
                  }}
                  size="large"
                />
              </div>
              <TextField
                label={`Nhận xét (${reviewComment.length}/1000)`}
                multiline
                rows={4}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value.slice(0, 1000))}
                placeholder="Chia sẻ trải nghiệm của bạn sau khi học khóa học này..."
                fullWidth
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2, justifyContent: "space-between" }}>
            <div>
              {myCourseReview && (
                <Button
                  color="error"
                  onClick={() => void handleDeleteLearningReview()}
                  disabled={reviewSubmitting}
                  sx={{ textTransform: "none" }}
                >
                  Xóa đánh giá
                </Button>
              )}
            </div>
            <Stack direction="row" spacing={1}>
              <Button
                onClick={() => setReviewDialogOpen(false)}
                disabled={reviewSubmitting}
                sx={{ textTransform: "none" }}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={reviewSubmitting}
                sx={{ textTransform: "none", fontWeight: 700 }}
              >
                {reviewSubmitting
                  ? "Đang lưu..."
                  : myCourseReview
                    ? "Lưu thay đổi"
                    : "Gửi đánh giá"}
              </Button>
            </Stack>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
