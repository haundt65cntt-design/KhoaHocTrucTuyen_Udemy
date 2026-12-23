"use client";

import { type FormEvent, useEffect, useState } from "react";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PlayCircleFilledWhiteOutlinedIcon from "@mui/icons-material/PlayCircleFilledWhiteOutlined";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import { Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material";
import Link from "next/link";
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
  saveCourseReview,
  type CourseReview,
} from "../../../lib/student-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { canAccessFullCourseContent } from "../../../lib/use-catalog-courses";
import { useStudentStore } from "../../../lib/use-student-store";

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
  const courseTitle = course.customTitle ?? t(course.titleKey);
  const auth = useAuthSession();
  const { store: adminStore } = useAdminStore();
  const { store, error: loadError } = useStudentStore();
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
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
  const rawReview = store?.reviews.find((item) => item.courseId === course.id);
  const adminModeration = rawReview
    ? adminStore?.reviews.find((item) => item.id === rawReview.id)
    : undefined;
  const review =
    adminModeration?.trangThai === "An" ? undefined : rawReview;
  const purchaseStatus = getCoursePurchaseStatus(store, course.id);
  const isPurchased = purchaseStatus === "approved";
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

  const handleReviewSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isPurchased) {
      return;
    }

    const nextReview: CourseReview = {
      id: `review-${course.id}-${Date.now()}`,
      courseId: course.id,
      rating,
      comment: reviewComment.trim(),
      author: auth.user?.name || "Học viên",
      createdAt: new Date().toISOString(),
    };

    try {
      saveCourseReview(nextReview);
      setReviewComment("");
      setActionError("");
      setMessage("Đã lưu đánh giá trong trình duyệt này.");
    } catch (reviewError) {
      setActionError(
        reviewError instanceof Error
          ? reviewError.message
          : "Không thể lưu đánh giá.",
      );
      setMessage("");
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
            <strong>{course.rating}</strong>
            <span
              className={styles.stars}
              aria-label={`${course.rating} trên 5 sao`}
            >
              <StarRoundedIcon />
              <StarRoundedIcon />
              <StarRoundedIcon />
              <StarRoundedIcon />
              <StarRoundedIcon />
            </span>
            <span>({course.reviews})</span>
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
                                      <span className={styles.lockedVideoHint}>
                                        <LockOutlinedIcon aria-hidden="true" />
                                        <span>Mua khóa học để xem</span>
                                      </span>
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
              <h2>Đánh giá khóa học</h2>
              <p className={styles.reviewNote}>
                Đánh giá demo được lưu trong trình duyệt và chỉ người đã mua khóa học mới có thể gửi.
              </p>
              {review ? (
                <article className={styles.reviewCard}>
                  <div className={styles.reviewHeader}>
                    <strong>{review.author}</strong>
                    <span>{review.rating} / 5 ★</span>
                  </div>
                  <p>{review.comment}</p>
                  <time dateTime={review.createdAt}>
                    {new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(
                      new Date(review.createdAt),
                    )}
                  </time>
                </article>
              ) : (
                <p className={styles.reviewNote}>Chưa có đánh giá demo cho khóa học này.</p>
              )}

              {isPurchased ? (
                <form className={styles.reviewForm} onSubmit={handleReviewSubmit}>
                  <label htmlFor="review-rating">Điểm đánh giá</label>
                  <select
                    id="review-rating"
                    value={rating}
                    onChange={(event) => setRating(Number(event.target.value))}
                  >
                    {[5, 4, 3, 2, 1].map((value) => (
                      <option key={value} value={value}>{value} / 5 sao</option>
                    ))}
                  </select>
                  <label htmlFor="review-comment">Nhận xét</label>
                  <textarea
                    id="review-comment"
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value)}
                    required
                    minLength={5}
                    maxLength={1000}
                    rows={4}
                    placeholder="Chia sẻ trải nghiệm học của bạn"
                  />
                  <button type="submit">Lưu đánh giá demo</button>
                </form>
              ) : (
                <p className={styles.reviewNote}>
                  Hoàn tất đơn hàng demo để gửi đánh giá.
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
                  disabled={!store}
                  onClick={handleAddToCart}
                >
                  {isInCart ? "Đã có trong giỏ hàng" : "Thêm vào giỏ hàng"}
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
                store && (
                  <Link className={styles.cartLink} href="/cart">
                    Đi đến giỏ hàng
                  </Link>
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
