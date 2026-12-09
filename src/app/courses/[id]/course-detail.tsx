"use client";

import { type FormEvent, useState } from "react";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import Link from "next/link";
import AccountHeaderActions from "../../../components/account-header-actions";
import SiteFooter from "../../../components/site-footer";
import { useLanguage } from "../../../i18n/language-provider";
import {
  categoryMessages,
  type Course,
  type CourseDetails,
} from "../../../lib/course-catalog";
import {
  addCourseToCart,
  getCoursePurchaseStatus,
  saveCourseReview,
  type CourseReview,
} from "../../../lib/student-store";
import { useAdminStore } from "../../../lib/use-admin-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { useStudentStore } from "../../../lib/use-student-store";
import styles from "./course-detail.module.css";

type CourseDetailProps = {
  course: Course;
  details: CourseDetails;
};

export default function CourseDetail({
  course,
  details,
}: CourseDetailProps) {
  const { t } = useLanguage();
  const auth = useAuthSession();
  const { store: adminStore } = useAdminStore();
  const { store, error: loadError } = useStudentStore();
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const lessonCount = details.curriculum.reduce(
    (total, section) => total + section.lessons.length,
    0,
  );
  const rawReview = store?.reviews.find((item) => item.courseId === course.id);
  const adminModeration = rawReview
    ? adminStore?.reviews.find((item) => item.id === rawReview.id)
    : undefined;
  const review =
    adminModeration?.trangThai === "An" ? undefined : rawReview;
  const purchaseStatus = getCoursePurchaseStatus(store, course.id);
  const isPurchased = purchaseStatus === "approved";
  const isPendingApproval = purchaseStatus === "pending";
  const isInCart = store?.cartCourseIds.includes(course.id);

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
          <h1>{t(course.titleKey)}</h1>
          <p className={styles.description}>{details.description}</p>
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
        </div>
      </section>

      <main className={styles.main}>
        <div className={styles.contentLayout}>
          <div className={styles.contentColumn}>
            <section className={styles.contentSection}>
              <h2>{t("courseOutcomes")}</h2>
              <ul className={styles.outcomes}>
                {details.outcomes.map((outcome) => (
                  <li key={outcome}>
                    <CheckCircleOutlineRoundedIcon aria-hidden="true" />
                    <span>{outcome}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={styles.contentSection}>
              <div className={styles.sectionHeading}>
                <h2>{t("courseCurriculum")}</h2>
                <p>
                  {details.curriculum.length} {t("courseSections")} ·{" "}
                  {lessonCount} {t("courseLessons")}
                </p>
              </div>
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
                      {section.lessons.map((lesson) => (
                        <li key={lesson}>{lesson}</li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </section>

            <section className={styles.contentSection}>
              <h2>{t("courseRequirements")}</h2>
              <ul className={styles.requirements}>
                {details.requirements.map((requirement) => (
                  <li key={requirement}>{requirement}</li>
                ))}
              </ul>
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
              aria-label={t(course.titleKey)}
              style={{
                backgroundImage: `linear-gradient(135deg, rgba(20, 17, 44, .12), rgba(20, 17, 44, .25)), url("${course.image}")`,
              }}
            >
              <span>{course.mark}</span>
            </div>
            <div className={styles.purchaseBody}>
              <div className={styles.price}>
                <strong>{course.price}</strong>
                <del>{course.oldPrice}</del>
              </div>
              {isPurchased ? (
                <Link className={styles.enrollButton} href={`/learn/${course.id}`}>
                  Tiếp tục học
                </Link>
              ) : isPendingApproval ? (
                <Link className={styles.enrollButton} href="/my-courses">
                  Chờ Admin duyệt đơn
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
              {store && (
                <Link className={styles.cartLink} href="/cart">
                  Đi đến giỏ hàng
                </Link>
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
      <SiteFooter />
    </div>
  );
}
