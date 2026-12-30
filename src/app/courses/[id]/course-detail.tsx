"use client";

import { type FormEvent, useEffect, useState } from "react";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PlayCircleFilledWhiteOutlinedIcon from "@mui/icons-material/PlayCircleFilledWhiteOutlined";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import ThumbDownOffAltRoundedIcon from "@mui/icons-material/ThumbDownOffAltRounded";
import ThumbUpOffAltRoundedIcon from "@mui/icons-material/ThumbUpOffAltRounded";
import { Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AccountHeaderActions from "../../../components/account-header-actions";
import HlsVideoPlayer from "../../../components/hls-video-player";
import SiteFooter from "../../../components/site-footer";
import { useLanguage } from "../../../i18n/language-provider";
import {
  categoryMessages,
  type Course,
  type CourseDetails,
} from "../../../lib/course-catalog";
import { getMediaBlob } from "../../../lib/media-store";
import {
  addCourseToCart,
  getCoursePurchaseStatus,
} from "../../../lib/student-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { canAccessFullCourseContent } from "../../../lib/use-catalog-courses";
import { useStudentStore } from "../../../lib/use-student-store";
import { getFriendlyApiErrorMessage } from "../../../services/api";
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
} from "../../../services/vod-api";
import styles from "./course-detail.module.css";

type CourseDetailProps = {
  course: Course;
  details: CourseDetails;
  resolvedMedia?: Record<string, string>;
};

export default function CourseDetail({
  course,
  details,
  resolvedMedia = {},
}: CourseDetailProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const courseTitle = course.customTitle ?? t(course.titleKey);
  const auth = useAuthSession();
  const { store, error: loadError } = useStudentStore();
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [reviews, setReviews] = useState<BackendCourseReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState("");
  const [reviewActionError, setReviewActionError] = useState("");
  const [reviewActionMessage, setReviewActionMessage] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<number | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [hasEnrolledBackend, setHasEnrolledBackend] = useState(false);
  const [previewLesson, setPreviewLesson] = useState<{
    title: string;
    videoSource: string;
  } | null>(null);
  const lessonCount = details.curriculum.reduce(
    (total, section) => total + section.lessons.length,
    0,
  );
  const courseImage = course.image.startsWith("media:")
    ? resolvedMedia[course.image] ?? ""
    : course.image;
  const purchaseStatus = getCoursePurchaseStatus(store, course.id);
  const isPurchased = purchaseStatus === "approved" || hasEnrolledBackend;
  const isCourseOwnerOrAdmin = canAccessFullCourseContent(auth.user, course);
  const isCourseCreator =
    auth.status === "signed-in" &&
    auth.user?.role === "GiangVien" &&
    typeof course.ownerId === "number" &&
    course.ownerId === auth.user.id;
  const hasFullLessonAccess = isPurchased || isCourseOwnerOrAdmin;
  const isInCart = store?.cartCourseIds.includes(course.id);
  const [loadingLessonId, setLoadingLessonId] = useState<string | null>(null);

  useEffect(() => {
    const activeBlobUrl =
      previewLesson?.videoSource?.startsWith("blob:") &&
      !Object.values(resolvedMedia).includes(previewLesson.videoSource)
        ? previewLesson.videoSource
        : "";
    return () => {
      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
    };
  }, [previewLesson?.videoSource, resolvedMedia]);

  const handleOpenLessonVideo = async (lesson: {
    id?: string;
    vodLessonId?: string | number;
    title: string;
    videoSource?: string;
  }) => {
    setActionError("");
    if (lesson.vodLessonId) {
      const key = String(lesson.id ?? lesson.vodLessonId);
      setLoadingLessonId(key);
      try {
        const playback = await getLessonPlayback(lesson.vodLessonId);
        if (playback.videoStatus === "READY" && playback.manifestUrl) {
          setPreviewLesson({
            title: lesson.title,
            videoSource: resolvePlaybackManifestUrl(playback.manifestUrl),
          });
          return;
        }
        const blob = await getMediaBlob(
          `media:vod-fallback:${lesson.vodLessonId}`,
        ).catch(() => null);
        if (blob) {
          setPreviewLesson({
            title: lesson.title,
            videoSource: URL.createObjectURL(blob),
          });
          return;
        }
        if (lesson.videoSource && !lesson.videoSource.includes("/vod/lessons/")) {
          setPreviewLesson({
            title: lesson.title,
            videoSource: lesson.videoSource,
          });
          return;
        }
        setActionError(
          `Video "${lesson.title}" hiện đang ở trạng thái: ${playback.videoStatus}. Vui lòng kiểm tra lại sau khi nén HLS xong.`,
        );
      } catch (err) {
        const blob = await getMediaBlob(
          `media:vod-fallback:${lesson.vodLessonId}`,
        ).catch(() => null);
        if (blob) {
          setPreviewLesson({
            title: lesson.title,
            videoSource: URL.createObjectURL(blob),
          });
          return;
        }
        if (lesson.videoSource && !lesson.videoSource.includes("/vod/lessons/")) {
          setPreviewLesson({
            title: lesson.title,
            videoSource: lesson.videoSource,
          });
          return;
        }
        const rawMsg =
          err instanceof Error
            ? err.message
            : "Không thể tải video bài học từ máy chủ.";
        if (rawMsg.toLowerCase().includes("chưa sẵn sàng")) {
          setActionError(
            isCourseCreator
              ? `Video "${lesson.title}" chưa hoàn tất nén HLS trên máy chủ. Hãy vào "Chỉnh sửa khóa học" → bấm "Đổi video MP4" để tải lại video nếu bị treo quá lâu.`
              : `Video "${lesson.title}" đang được máy chủ xử lý. Vui lòng thử lại sau ít phút.`,
          );
        } else {
          setActionError(rawMsg);
        }
      } finally {
        setLoadingLessonId(null);
      }
      return;
    }

    if (lesson.videoSource) {
      setPreviewLesson({
        title: lesson.title,
        videoSource: lesson.videoSource,
      });
      return;
    }
    setActionError("Bài học này chưa có video để phát.");
  };

  const handleBuyNow = () => {
    const checkoutUrl = `/checkout?courseIds=${encodeURIComponent(String(course.id))}`;
    if (auth.status !== "signed-in") {
      router.push(`/login?redirect=${encodeURIComponent(checkoutUrl)}`);
      return;
    }
    router.push(checkoutUrl);
  };

  const handleAddToCart = () => {
    try {
      const result = addCourseToCart(course.id);
      setActionError("");
      setMessage(
        result === "added"
          ? "Đã thêm khóa học vào giỏ hàng."
          : result === "already-in-cart"
            ? "Khóa học này đã có trong giỏ hàng."
            : "Bạn đã sở hữu khóa học này.",
      );
    } catch (cartError) {
      setActionError(
        cartError instanceof Error
          ? cartError.message
          : "Không thể cập nhật giỏ hàng.",
      );
      setMessage("");
    }
  };

  useEffect(() => {
    let active = true;
    getCourseReviewsApi(course.id)
      .then((list) => {
        if (!active) return;
        setReviews(list);
        setReviewsError("");
      })
      .catch((err) => {
        if (!active) return;
        setReviewsError(
          getFriendlyApiErrorMessage(err, "Không thể tải đánh giá khóa học."),
        );
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [course.id]);

  useEffect(() => {
    if (
      auth.status !== "signed-in" ||
      auth.user?.role !== "HocVien" ||
      purchaseStatus === "approved"
    ) {
      return;
    }
    let active = true;
    getMyOrdersApi(1, 50)
      .then((res) => {
        if (!active) return;
        const enrolled = res.items.some(
          (order) =>
            order.trangThai === "DaThanhToan" &&
            order.chiTietDonHang?.some((item) => item.maKhoaHoc === course.id),
        );
        setHasEnrolledBackend(enrolled);
      })
      .catch(() => {
        // Bỏ qua nếu chưa có đơn hàng
      });
    return () => {
      active = false;
    };
  }, [auth.status, auth.user?.role, course.id, purchaseStatus]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [expandedReviewIds, setExpandedReviewIds] = useState<number[]>([]);
  const [helpfulVotes, setHelpfulVotes] = useState<Record<number, "up" | "down">>({});

  const reloadReviews = async () => {
    const list = await getCourseReviewsApi(course.id);
    setReviews(list);
    setNowMs(Date.now());
  };

  const reviewCount = reviews.length;
  const averageRatingValue =
    reviewCount > 0
      ? reviews.reduce((sum, item) => sum + Number(item.soSao || 0), 0) /
        reviewCount
      : 0;
  const averageRatingDisplay =
    reviewCount > 0 ? averageRatingValue.toFixed(1).replace(".", ",") : "0,0";

  const formatRelativeTimeVi = (iso: string) => {
    const diffMs = nowMs - new Date(iso).getTime();
    if (!Number.isFinite(diffMs) || diffMs < 60_000) return "Vừa xong";
    const mins = Math.floor(diffMs / 60_000);
    if (mins < 60) return `${mins} phút trước`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} ngày trước`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months} tháng trước`;
    return `${Math.floor(months / 12)} năm trước`;
  };

  const displayedReviews = showAllReviews ? reviews : reviews.slice(0, 4);

  const myReview =
    auth.status === "signed-in" && auth.user
      ? reviews.find((item) => item.maNguoiDung === auth.user?.id)
      : undefined;

  const canStudentReview =
    auth.status === "signed-in" &&
    auth.user?.role === "HocVien" &&
    isPurchased;

  const handleReviewSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canStudentReview) return;

    const trimmedComment = reviewComment.trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setReviewActionError("Số sao phải là số nguyên từ 1 đến 5.");
      return;
    }
    if (trimmedComment.length > 1000) {
      setReviewActionError("Bình luận tối đa 1000 ký tự.");
      return;
    }

    setReviewSubmitting(true);
    setReviewActionError("");
    setReviewActionMessage("");
    try {
      if (editingReviewId !== null) {
        await updateReviewApi(editingReviewId, {
          soSao: rating,
          binhLuan: trimmedComment,
        });
        setReviewActionMessage("Đã cập nhật đánh giá của bạn.");
        setEditingReviewId(null);
      } else {
        await createCourseReviewApi(course.id, {
          soSao: rating,
          binhLuan: trimmedComment || undefined,
        });
        setReviewActionMessage("Đã gửi đánh giá khóa học thành công.");
      }
      setReviewComment("");
      setRating(5);
      await reloadReviews();
    } catch (reviewError) {
      setReviewActionError(
        getFriendlyApiErrorMessage(reviewError, "Không thể lưu đánh giá."),
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleStartEditReview = (target: BackendCourseReview) => {
    setEditingReviewId(target.maDanhGia);
    setRating(target.soSao);
    setReviewComment(target.binhLuan ?? "");
    setReviewActionError("");
    setReviewActionMessage("");
  };

  const handleCancelEditReview = () => {
    setEditingReviewId(null);
    setRating(5);
    setReviewComment("");
    setReviewActionError("");
  };

  const handleDeleteReview = async (reviewId: number) => {
    if (!window.confirm("Bạn có chắc muốn xóa đánh giá này không?")) {
      return;
    }
    setReviewSubmitting(true);
    setReviewActionError("");
    setReviewActionMessage("");
    try {
      await deleteReviewApi(reviewId);
      if (editingReviewId === reviewId) {
        handleCancelEditReview();
      }
      setReviewActionMessage("Đã xóa đánh giá của bạn.");
      await reloadReviews();
    } catch (reviewError) {
      setReviewActionError(
        getFriendlyApiErrorMessage(reviewError, "Không thể xóa đánh giá."),
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.brand} href="/" aria-label="Udemy trang chủ">
            <span className={styles.brandCaret} aria-hidden="true">
              ^
            </span>
            udemy
          </Link>
          <Link className={styles.backLink} href="/courses">
            ← {t("viewAll")}
          </Link>
          <AccountHeaderActions auth={auth} />
        </div>
      </header>

      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/">{t("explore")}</Link>
        <span aria-hidden="true">/</span>
        <Link href="/courses">{t("viewAll")}</Link>
        <span aria-hidden="true">/</span>
        <span>{t(categoryMessages[course.category])}</span>
      </nav>

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <p className={styles.category}>
            {t(categoryMessages[course.category])}
          </p>
          <h1>{courseTitle}</h1>
          <div className={styles.rating}>
            <strong>{averageRatingDisplay}</strong>
            <span
              className={styles.stars}
              aria-label={`${averageRatingDisplay} trên 5 sao`}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <StarRoundedIcon
                  key={star}
                  style={{
                    opacity:
                      reviewCount > 0 && star <= Math.round(averageRatingValue)
                        ? 1
                        : 0.35,
                  }}
                />
              ))}
            </span>
            <span>({reviewCount} xếp hạng)</span>
            <span>
              {course.students} {t("students")}
            </span>
          </div>
          <p className={styles.instructorLine}>
            {t("courseInstructor")}: <strong>{course.instructor}</strong>
          </p>
          {isCourseCreator && (
            <div style={{ marginTop: 14 }}>
              <Link
                href={`/instructor/courses/${course.id}/edit`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 14px",
                  borderRadius: 4,
                  border: "1px solid rgba(255, 255, 255, 0.45)",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Chỉnh sửa khóa học
              </Link>
            </div>
          )}
        </div>
      </section>

      <main className={styles.main}>
        <div className={styles.contentLayout}>
          <div className={styles.contentColumn}>
            {details.outcomes.length > 0 && (
              <section className={styles.contentSection}>
                <h2>{t("courseOutcomes")}</h2>
                <ul className={styles.outcomes}>
                  {details.outcomes.map((outcome, idx) => (
                    <li key={`${outcome}-${idx}`}>
                      <CheckCircleOutlineRoundedIcon aria-hidden="true" />
                      <span>{outcome}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className={styles.contentSection}>
              <div className={styles.sectionHeading}>
                <h2>{t("courseCurriculum")}</h2>
                <p>
                  {details.curriculum.length} {t("courseSections")} ·{" "}
                  {lessonCount} {t("courseLessons")}
                </p>
              </div>
              {actionError && (
                <p className={styles.actionError} role="alert" style={{ marginBottom: 12 }}>
                  {actionError}
                </p>
              )}
              <div className={styles.curriculum}>
                {details.curriculum.map((section, index) => (
                  <details key={section.title} open={index === 0}>
                    <summary>
                      <strong>{section.title}</strong>
                      <span>
                        {section.lessons.length} {t("courseLessons")}
                      </span>
                    </summary>
                    <ul>
                      {section.lessonItems?.length
                        ? section.lessonItems.map((lesson, lessonIndex) => {
                            const canWatchVideo = Boolean(
                              lesson.isPreview || hasFullLessonAccess,
                            );
                            const videoSource = canWatchVideo
                              ? lesson.videoUrl?.startsWith("media:")
                                ? resolvedMedia[lesson.videoUrl]
                                : lesson.videoUrl?.startsWith("/")
                                  ? resolvePlaybackManifestUrl(lesson.videoUrl)
                                  : lesson.videoUrl?.startsWith("http://") ||
                                      lesson.videoUrl?.startsWith("https://")
                                    ? lesson.videoUrl
                                    : undefined
                              : undefined;
                            const hasPlayableEntry = Boolean(
                              videoSource || lesson.vodLessonId,
                            );
                            const lessonKey =
                              lesson.id ?? `${lesson.title}-${lessonIndex}`;

                            return (
                              <li
                                className={styles.curriculumLesson}
                                key={lessonKey}
                              >
                                <span className={styles.lessonTitle}>
                                  {lesson.title}
                                </span>
                                <div className={styles.lessonActions}>
                                  {lesson.type === "video" &&
                                    (hasPlayableEntry || !canWatchVideo) &&
                                    (canWatchVideo ? (
                                      hasPlayableEntry ? (
                                        <button
                                          className={styles.previewButton}
                                          type="button"
                                          disabled={
                                            loadingLessonId ===
                                            String(
                                              lesson.id ??
                                                lesson.vodLessonId ??
                                                "",
                                            )
                                          }
                                          onClick={() =>
                                            void handleOpenLessonVideo({
                                              id: lesson.id,
                                              vodLessonId: lesson.vodLessonId,
                                              title: lesson.title,
                                              videoSource,
                                            })
                                          }
                                        >
                                          <PlayCircleFilledWhiteOutlinedIcon aria-hidden="true" />
                                          <span>
                                            {loadingLessonId ===
                                            String(
                                              lesson.id ??
                                                lesson.vodLessonId ??
                                                "",
                                            )
                                              ? "Đang tải..."
                                              : lesson.isPreview &&
                                                  !hasFullLessonAccess
                                                ? "Xem trước"
                                                : "Xem video"}
                                          </span>
                                        </button>
                                      ) : (
                                        <span
                                          className={styles.videoStatus}
                                          role="status"
                                        >
                                          Chưa có video
                                        </span>
                                      )
                                    ) : (
                                      <button
                                        className={`${styles.previewButton} ${styles.previewButtonLocked}`}
                                        type="button"
                                        disabled
                                        aria-disabled="true"
                                        title="Mua khóa học để xem video này"
                                      >
                                        <PlayCircleFilledWhiteOutlinedIcon aria-hidden="true" />
                                        <span>Xem video</span>
                                      </button>
                                    ))}
                                  {lesson.duration && (
                                    <span className={styles.lessonDuration}>
                                      {lesson.duration}
                                    </span>
                                  )}
                                </div>
                              </li>
                            );
                          })
                        : section.lessons.map((lesson) => (
                            <li key={lesson}>{lesson}</li>
                          ))}
                    </ul>
                  </details>
                ))}
              </div>
            </section>

            {details.requirements.length > 0 && (
              <section className={styles.contentSection}>
                <h2>{t("courseRequirements")}</h2>
                <ul className={styles.requirements}>
                  {details.requirements.map((requirement, idx) => (
                    <li key={`${requirement}-${idx}`}>{requirement}</li>
                  ))}
                </ul>
              </section>
            )}

            {details.targetAudiences && details.targetAudiences.length > 0 && (
              <section className={styles.contentSection}>
                <h2>Đối tượng của khóa học này</h2>
                <ul className={styles.requirements}>
                  {details.targetAudiences.map((audience, idx) => (
                    <li key={`${audience}-${idx}`}>{audience}</li>
                  ))}
                </ul>
              </section>
            )}

            <section className={styles.contentSection}>
              <h2>{t("courseFullDescription")}</h2>
              <p className={styles.courseDescription}>{details.description}</p>
            </section>

            <section className={styles.contentSection}>
              <h2>{t("courseInstructor")}</h2>
              <p className={styles.instructorName}>{course.instructor}</p>
              <p className={styles.instructorSummary}>
                Giảng viên hướng dẫn khóa học {t(categoryMessages[course.category])},
                tập trung vào kiến thức thực tế và bài tập dễ áp dụng.
              </p>
            </section>

            <section className={styles.contentSection}>
              <h2
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <StarRoundedIcon style={{ color: "#b4690e", fontSize: 24 }} />
                <span>
                  {reviewCount > 0
                    ? `Đánh giá khóa học ${averageRatingDisplay}`
                    : "Đánh giá khóa học (chưa có đánh giá)"}
                </span>
                <span style={{ color: "#6a6f73", fontWeight: 600 }}>•</span>
                <span>{reviewCount} lượt đánh giá</span>
              </h2>
              {reviewsError && (
                <p className={styles.actionError} role="alert">
                  {reviewsError}
                </p>
              )}
              {reviewsLoading ? (
                <p className={styles.reviewNote}>Đang tải đánh giá...</p>
              ) : reviews.length > 0 ? (
                <>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                      gap: "20px 24px",
                      marginBottom: "18px",
                    }}
                  >
                    {displayedReviews.map((rev) => {
                      const authorName = rev.nguoiDung?.hoTen || "Học viên";
                      const initials = authorName
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() ?? "")
                        .join("");
                      const isMine =
                        auth.status === "signed-in" &&
                        auth.user?.id === rev.maNguoiDung;
                      const commentText = rev.binhLuan ?? "";
                      const isLong = commentText.length > 160;
                      const isExpanded = expandedReviewIds.includes(rev.maDanhGia);
                      const shownComment =
                        isLong && !isExpanded
                          ? `${commentText.slice(0, 160).trimEnd()}...`
                          : commentText;

                      return (
                        <article
                          key={rev.maDanhGia}
                          style={{
                            borderTop: "1px solid #d1d7dc",
                            paddingTop: "16px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "10px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "10px",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                              }}
                            >
                              {rev.nguoiDung?.anhDaiDien ? (
                                <span
                                  role="img"
                                  aria-label={authorName}
                                  style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: "50%",
                                    backgroundImage: `url("${rev.nguoiDung.anhDaiDien}")`,
                                    backgroundSize: "cover",
                                    backgroundPosition: "center",
                                    display: "inline-block",
                                    flexShrink: 0,
                                  }}
                                />
                              ) : (
                                <span
                                  aria-hidden="true"
                                  style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: "50%",
                                    backgroundColor: "#2d2f31",
                                    color: "#ffffff",
                                    fontWeight: 700,
                                    fontSize: 14,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                  }}
                                >
                                  {initials || "HV"}
                                </span>
                              )}
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                  <strong style={{ fontSize: 15, color: "#2d2f31" }}>
                                    {authorName}
                                  </strong>
                                  {isMine && (
                                    <span
                                      style={{
                                        fontSize: 12,
                                        color: "#5624d0",
                                        fontWeight: 600,
                                      }}
                                    >
                                      (Bạn)
                                    </span>
                                  )}
                                </div>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 6,
                                    marginTop: 2,
                                  }}
                                >
                                  <span
                                    aria-label={`${rev.soSao} trên 5 sao`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      color: "#b4690e",
                                    }}
                                  >
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <StarRoundedIcon
                                        key={star}
                                        style={{
                                          fontSize: 16,
                                          opacity: star <= rev.soSao ? 1 : 0.25,
                                        }}
                                      />
                                    ))}
                                  </span>
                                  <time
                                    dateTime={rev.createdAt}
                                    style={{ fontSize: 12, color: "#6a6f73", fontWeight: 600 }}
                                  >
                                    {formatRelativeTimeVi(rev.createdAt)}
                                  </time>
                                </div>
                              </div>
                            </div>

                            {isMine && (
                              <div style={{ display: "flex", gap: "6px" }}>
                                <button
                                  type="button"
                                  onClick={() => handleStartEditReview(rev)}
                                  disabled={reviewSubmitting}
                                  style={{
                                    border: "1px solid #d1d7dc",
                                    background: "#fff",
                                    padding: "4px 8px",
                                    borderRadius: "4px",
                                    cursor: "pointer",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                  }}
                                >
                                  Sửa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReview(rev.maDanhGia)}
                                  disabled={reviewSubmitting}
                                  style={{
                                    border: "1px solid #fca5a5",
                                    background: "#fef2f2",
                                    color: "#b91c1c",
                                    padding: "4px 8px",
                                    borderRadius: "4px",
                                    cursor: "pointer",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                  }}
                                >
                                  Xóa
                                </button>
                              </div>
                            )}
                          </div>

                          {commentText && (
                            <div style={{ fontSize: 14, lineHeight: 1.5, color: "#2d2f31" }}>
                              <p style={{ margin: 0 }}>{shownComment}</p>
                              {isLong && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedReviewIds((prev) =>
                                      isExpanded
                                        ? prev.filter((id) => id !== rev.maDanhGia)
                                        : [...prev, rev.maDanhGia],
                                    )
                                  }
                                  style={{
                                    background: "none",
                                    border: "none",
                                    padding: 0,
                                    marginTop: 6,
                                    color: "#5624d0",
                                    fontWeight: 700,
                                    fontSize: 13,
                                    textDecoration: "underline",
                                    cursor: "pointer",
                                  }}
                                >
                                  {isExpanded ? "Thu gọn" : "Hiển thị thêm"}
                                </button>
                              )}
                            </div>
                          )}

                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "10px",
                              marginTop: "2px",
                              color: "#6a6f73",
                              fontSize: "12px",
                            }}
                          >
                            <span>Hữu ích?</span>
                            <button
                              type="button"
                              aria-label="Đánh dấu hữu ích"
                              onClick={() =>
                                setHelpfulVotes((prev) => {
                                  const next = { ...prev };
                                  if (next[rev.maDanhGia] === "up") {
                                    delete next[rev.maDanhGia];
                                  } else {
                                    next[rev.maDanhGia] = "up";
                                  }
                                  return next;
                                })
                              }
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: 32,
                                height: 32,
                                borderRadius: "50%",
                                border:
                                  helpfulVotes[rev.maDanhGia] === "up"
                                    ? "1px solid #5624d0"
                                    : "1px solid #d1d7dc",
                                background:
                                  helpfulVotes[rev.maDanhGia] === "up"
                                    ? "#f3efff"
                                    : "#fff",
                                color:
                                  helpfulVotes[rev.maDanhGia] === "up"
                                    ? "#5624d0"
                                    : "#2d2f31",
                                cursor: "pointer",
                              }}
                            >
                              <ThumbUpOffAltRoundedIcon style={{ fontSize: 16 }} />
                            </button>
                            <button
                              type="button"
                              aria-label="Đánh dấu chưa hữu ích"
                              onClick={() =>
                                setHelpfulVotes((prev) => {
                                  const next = { ...prev };
                                  if (next[rev.maDanhGia] === "down") {
                                    delete next[rev.maDanhGia];
                                  } else {
                                    next[rev.maDanhGia] = "down";
                                  }
                                  return next;
                                })
                              }
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: 32,
                                height: 32,
                                borderRadius: "50%",
                                border:
                                  helpfulVotes[rev.maDanhGia] === "down"
                                    ? "1px solid #5624d0"
                                    : "1px solid #d1d7dc",
                                background:
                                  helpfulVotes[rev.maDanhGia] === "down"
                                    ? "#f3efff"
                                    : "#fff",
                                color:
                                  helpfulVotes[rev.maDanhGia] === "down"
                                    ? "#5624d0"
                                    : "#2d2f31",
                                cursor: "pointer",
                              }}
                            >
                              <ThumbDownOffAltRoundedIcon style={{ fontSize: 16 }} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {reviews.length > 4 && (
                    <div style={{ marginBottom: "18px" }}>
                      <button
                        type="button"
                        onClick={() => setShowAllReviews((prev) => !prev)}
                        style={{
                          border: "1px solid #5624d0",
                          background: "#fff",
                          color: "#5624d0",
                          padding: "8px 16px",
                          borderRadius: "4px",
                          fontWeight: 700,
                          fontSize: 14,
                          cursor: "pointer",
                        }}
                      >
                        {showAllReviews
                          ? "Thu gọn đánh giá"
                          : `Hiển thị tất cả đánh giá (${reviews.length})`}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className={styles.reviewNote}>
                  Chưa có đánh giá nào cho khóa học này.
                </p>
              )}

              {reviewActionError && (
                <p className={styles.actionError} role="alert">
                  {reviewActionError}
                </p>
              )}
              {reviewActionMessage && (
                <p className={styles.actionMessage} role="status">
                  {reviewActionMessage}
                </p>
              )}

              {canStudentReview ? (
                !myReview || editingReviewId !== null ? (
                  <form className={styles.reviewForm} onSubmit={handleReviewSubmit}>
                    <label htmlFor="review-rating">
                      {editingReviewId !== null
                        ? "Cập nhật điểm đánh giá"
                        : "Điểm đánh giá"}
                    </label>
                    <select
                      id="review-rating"
                      value={rating}
                      onChange={(event) => setRating(Number(event.target.value))}
                      disabled={reviewSubmitting}
                    >
                      {[5, 4, 3, 2, 1].map((value) => (
                        <option key={value} value={value}>
                          {value} / 5 sao
                        </option>
                      ))}
                    </select>
                    <label htmlFor="review-comment">
                      Nhận xét ({reviewComment.length}/1000)
                    </label>
                    <textarea
                      id="review-comment"
                      value={reviewComment}
                      onChange={(event) => setReviewComment(event.target.value)}
                      maxLength={1000}
                      rows={4}
                      disabled={reviewSubmitting}
                      placeholder="Chia sẻ trải nghiệm học của bạn (tùy chọn, tối đa 1000 ký tự)"
                    />
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button type="submit" disabled={reviewSubmitting}>
                        {reviewSubmitting
                          ? "Đang xử lý..."
                          : editingReviewId !== null
                            ? "Lưu thay đổi"
                            : "Gửi đánh giá"}
                      </button>
                      {editingReviewId !== null && (
                        <button
                          type="button"
                          onClick={handleCancelEditReview}
                          disabled={reviewSubmitting}
                          style={{
                            background: "#f7f9fa",
                            color: "#2d2f31",
                            border: "1px solid #d1d7dc",
                          }}
                        >
                          Hủy
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <p className={styles.reviewNote}>
                    Bạn đã đánh giá khóa học này. Bạn có thể bấm Sửa hoặc Xóa ở đánh giá của mình phía trên.
                  </p>
                )
              ) : (
                <p className={styles.reviewNote}>
                  {auth.status !== "signed-in"
                    ? "Đăng nhập bằng tài khoản học viên đã đăng ký khóa học để gửi đánh giá."
                    : auth.user?.role !== "HocVien"
                      ? "Chỉ tài khoản học viên đã đăng ký khóa học mới có thể gửi đánh giá."
                      : "Hoàn tất đăng ký khóa học để gửi đánh giá."}
                </p>
              )}
            </section>
          </div>

          <aside className={styles.purchaseCard}>
            <div
              className={styles.preview}
              role="img"
              aria-label={courseTitle}
              style={{
                backgroundImage: `linear-gradient(135deg, rgba(20, 17, 44, .12), rgba(20, 17, 44, .25)), url("${courseImage}")`,
              }}
            >
              {!course.hasCustomThumbnail && <span>{course.mark}</span>}
            </div>
            <div className={styles.purchaseBody}>
              <div className={styles.price}>
                <strong>{course.price}</strong>
                <del>{course.oldPrice}</del>
              </div>
              {isCourseOwnerOrAdmin ? (
                <Link className={styles.enrollButton} href={`/learn/${course.id}`}>
                  Vào học / Xem trước khóa học
                </Link>
              ) : isPurchased ? (
                <Link className={styles.enrollButton} href={`/learn/${course.id}`}>
                  Tiếp tục học
                </Link>
              ) : (
                <button
                  className={styles.enrollButton}
                  type="button"
                  onClick={handleBuyNow}
                >
                  Mua ngay
                </button>
              )}
              {isCourseOwnerOrAdmin ? (
                <Link
                  className={styles.cartLink}
                  href={`/instructor/courses/${course.id}/edit`}
                >
                  Chỉnh sửa khóa học
                </Link>
              ) : (
                !isPurchased && (
                  <div style={{ display: "grid", gap: "8px", marginTop: "8px" }}>
                    {store && (
                      <button
                        type="button"
                        className={styles.cartLink}
                        style={{
                          width: "100%",
                          cursor: "pointer",
                          background: "#fff",
                        }}
                        onClick={
                          isInCart ? () => router.push("/cart") : handleAddToCart
                        }
                      >
                        {isInCart
                          ? "Đã có trong giỏ hàng · Xem giỏ hàng"
                          : "Thêm vào giỏ hàng"}
                      </button>
                    )}
                  </div>
                )
              )}
              {(loadError || actionError) && (
                <p className={styles.actionError} role="alert">
                  {actionError || loadError}
                </p>
              )}
              {message && <p className={styles.actionMessage} role="status">{message}</p>}
              <p className={styles.guarantee}>Học mọi lúc, theo tiến độ của bạn</p>
              <div className={styles.includes}>
                <h2>{t("courseIncludes")}</h2>
                <ul>
                  <li>{t("lifetime")}</li>
                  <li>{t("ownPace")}</li>
                  <li>
                    {details.curriculum.length} {t("courseSections")} ·{" "}
                    {lessonCount} {t("courseLessons")}
                  </li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </main>
      <Dialog
        open={Boolean(previewLesson)}
        onClose={() => setPreviewLesson(null)}
        fullWidth
        maxWidth="md"
        aria-labelledby="course-video-preview-title"
      >
        {previewLesson && (
          <>
            <DialogTitle id="course-video-preview-title" sx={{ pr: 7 }}>
              {previewLesson.title}
              <IconButton
                aria-label="Đóng video xem trước"
                onClick={() => setPreviewLesson(null)}
                sx={{ position: "absolute", right: 8, top: 8 }}
              >
                <CloseRoundedIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <HlsVideoPlayer
                className={styles.previewDialogVideo}
                key={previewLesson.videoSource}
                src={resolvePlaybackManifestUrl(previewLesson.videoSource)}                ariaLabel={previewLesson.title}
                autoPlay
              />
            </DialogContent>
          </>
        )}
      </Dialog>
      <SiteFooter />
    </div>
  );
}
