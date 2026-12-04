"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "../../i18n/language-provider";
import { courses } from "../../lib/course-catalog";
import {
  removeCourseFromCart,
} from "../../lib/student-store";
import { useStudentStore } from "../../lib/use-student-store";
import styles from "./cart.module.css";

const formatPrice = (amount: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Không thể cập nhật giỏ hàng. Vui lòng thử lại.";
}

export default function CartContent() {
  const { t } = useLanguage();
  const { store, error: loadError } = useStudentStore();
  const [actionError, setActionError] = useState("");
  const error = actionError || loadError || "";

  const cartCourses = useMemo(
    () =>
      (store?.cartCourseIds ?? [])
        .map((courseId) => courses.find((course) => course.id === courseId))
        .filter((course) => course !== undefined),
    [store],
  );

  const subtotal = cartCourses.reduce(
    (total, course) => total + course.priceAmount,
    0,
  );

  const removeCourse = (courseId: number) => {
    try {
      removeCourseFromCart(courseId);
      setActionError("");
    } catch (removeError) {
      setActionError(getErrorMessage(removeError));
    }
  };

  if (!store && !error) {
    return <p className={styles.status} role="status">Đang tải giỏ hàng...</p>;
  }

  return (
    <div className={styles.layout}>
      <section className={styles.items} aria-label="Khóa học trong giỏ hàng">
        {error && <p className={styles.error} role="alert">{error}</p>}
        {!error && cartCourses.length === 0 ? (
          <div className={styles.empty}>
            <h2>Giỏ hàng của bạn đang trống</h2>
            <p>Khám phá khóa học và thêm khóa học bạn muốn học.</p>
            <Link className={styles.primaryLink} href="/courses">
              Khám phá khóa học
            </Link>
          </div>
        ) : (
          cartCourses.map((course) => (
            <article className={styles.item} key={course.id}>
              <Link
                className={styles.cover}
                href={`/courses/${course.id}`}
                style={{ backgroundImage: `url("${course.image}")` }}
                aria-label={`Xem ${t(course.titleKey)}`}
              >
                <span>{course.mark}</span>
              </Link>
              <div className={styles.itemDetails}>
                <Link href={`/courses/${course.id}`}>
                  <h2>{t(course.titleKey)}</h2>
                </Link>
                <p>{course.instructor}</p>
                <span>{course.rating} ★ · {course.reviews} đánh giá</span>
              </div>
              <div className={styles.itemActions}>
                <strong>{course.price}</strong>
                <button
                  type="button"
                  onClick={() => removeCourse(course.id)}
                  aria-label={`Xóa ${t(course.titleKey)} khỏi giỏ hàng`}
                >
                  Xóa
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {cartCourses.length > 0 && (
        <aside className={styles.summary}>
          <h2>Tổng cộng</h2>
          <p className={styles.subtotal}>
            <span>Tạm tính</span>
            <strong>{formatPrice(subtotal)}</strong>
          </p>
          <Link className={styles.primaryLink} href="/checkout">
            Tiếp tục thanh toán
          </Link>
          <Link className={styles.secondaryLink} href="/courses">
            Tiếp tục khám phá
          </Link>
          <p className={styles.demoNote}>
            Đây là giỏ hàng demo, được lưu trong trình duyệt này.
          </p>
        </aside>
      )}
    </div>
  );
}
