"use client";

import Link from "next/link";
import { useLanguage } from "../../i18n/language-provider";
import { courses } from "../../lib/course-catalog";
import { getCourseLessons } from "../../lib/course-lessons";
import { useStudentStore } from "../../lib/use-student-store";
import styles from "./my-courses.module.css";

export default function MyCoursesContent({
  checkoutComplete,
}: {
  checkoutComplete: boolean;
}) {
  const { t } = useLanguage();
  const { store, error } = useStudentStore();

  if (!store && !error) {
    return <p className={styles.status} role="status">Đang tải khóa học...</p>;
  }

  const purchases = (store?.purchases ?? [])
    .map((purchase) => ({
      purchase,
      course: courses.find((course) => course.id === purchase.courseId),
    }))
    .filter((item) => item.course !== undefined)
    .reverse();

  return (
    <div className={styles.content}>
      {checkoutComplete && (
        <p className={styles.success} role="status">
          Đơn hàng demo đã hoàn tất. Khóa học đã được thêm vào tài khoản trên trình duyệt này.
        </p>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {purchases.length === 0 && !error ? (
        <section className={styles.empty}>
          <h2>Bạn chưa có khóa học nào</h2>
          <p>Khóa học demo sẽ xuất hiện tại đây sau khi hoàn tất thanh toán mô phỏng.</p>
          <Link className={styles.primaryLink} href="/courses">
            Khám phá khóa học
          </Link>
        </section>
      ) : (
        <section className={styles.courseList} aria-label="Khóa học đã mua">
          {purchases.map(({ purchase, course }) => {
            if (!course || !store) {
              return null;
            }

            const lessonCount = getCourseLessons(course.id).length;
            const progress = store.progress.find(
              (item) => item.courseId === course.id,
            );
            const completedCount = Math.min(
              progress?.completedLessonIds.length ?? 0,
              lessonCount,
            );
            const percent =
              lessonCount === 0
                ? 0
                : Math.round((completedCount / lessonCount) * 100);

            return (
              <article className={styles.course} key={purchase.orderId + course.id}>
                <Link
                  className={styles.cover}
                  href={`/learn/${course.id}`}
                  style={{ backgroundImage: `url("${course.image}")` }}
                  aria-label={`Tiếp tục học ${t(course.titleKey)}`}
                >
                  <span>{course.mark}</span>
                </Link>
                <div className={styles.courseInfo}>
                  <p className={styles.instructor}>{course.instructor}</p>
                  <h2>{t(course.titleKey)}</h2>
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-label={`Tiến độ ${t(course.titleKey)}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                  >
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <p className={styles.progressLabel}>
                    {completedCount} / {lessonCount} bài học · {percent}%
                  </p>
                  <Link className={styles.primaryLink} href={`/learn/${course.id}`}>
                    {percent > 0 ? "Tiếp tục học" : "Bắt đầu học"}
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
