"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "../../i18n/language-provider";
import { removeCourseFromCart } from "../../lib/student-store";
import { useCatalogCourses } from "../../lib/use-catalog-courses";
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
  const router = useRouter();
  const courses = useCatalogCourses();
  const { store, error: loadError } = useStudentStore();
  const [actionError, setActionError] = useState("");
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[]>([]);
  const initializedSelection = useRef(false);
  const error = actionError || loadError || "";

  const cartCourses = useMemo(
    () =>
      (store?.cartCourseIds ?? [])
        .map((courseId) => courses.find((course) => course.id === courseId))
        .filter((course) => course !== undefined),
    [courses, store],
  );

  useEffect(() => {
    const cartIds = cartCourses.map((course) => course.id);
    if (!initializedSelection.current) {
      setSelectedCourseIds(cartIds);
      initializedSelection.current = cartIds.length > 0;
      return;
    }

    setSelectedCourseIds((selectedIds) =>
      selectedIds.filter((courseId) => cartIds.includes(courseId)),
    );
  }, [cartCourses]);

  const selectedCourses = cartCourses.filter((course) =>
    selectedCourseIds.includes(course.id),
  );
  const subtotal = selectedCourses.reduce(
    (total, course) => total + course.priceAmount,
    0,
  );
  const allSelected =
    cartCourses.length > 0 && selectedCourseIds.length === cartCourses.length;

  const removeCourse = (courseId: number) => {
    try {
      removeCourseFromCart(courseId);
      setActionError("");
    } catch (removeError) {
      setActionError(getErrorMessage(removeError));
    }
  };

  const toggleCourse = (courseId: number) => {
    setSelectedCourseIds((selectedIds) =>
      selectedIds.includes(courseId)
        ? selectedIds.filter((id) => id !== courseId)
        : [...selectedIds, courseId],
    );
  };

  const toggleAll = () => {
    setSelectedCourseIds(
      allSelected ? [] : cartCourses.map((course) => course.id),
    );
  };

  const continueToCheckout = () => {
    if (selectedCourseIds.length === 0) return;
    router.push(
      `/checkout?courseIds=${selectedCourseIds.join(",")}`,
    );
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
          <>
            <label className={styles.selectAll}>
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
              />
              <span>
                Chọn tất cả ({selectedCourseIds.length}/{cartCourses.length})
              </span>
            </label>
            {cartCourses.map((course) => {
              const courseTitle = course.customTitle ?? t(course.titleKey);
              return (
              <article className={styles.item} key={course.id}>
                <label className={styles.checkbox}>
                  <input
                    type="checkbox"
                    checked={selectedCourseIds.includes(course.id)}
                    onChange={() => toggleCourse(course.id)}
                    aria-label={`Chọn ${courseTitle} để thanh toán`}
                  />
                </label>
                <Link
                  className={styles.cover}
                  href={`/courses/${course.id}`}
                  style={{ backgroundImage: `url("${course.image}")` }}
                  aria-label={`Xem ${courseTitle}`}
                >
                  <span>{course.mark}</span>
                </Link>
                <div className={styles.itemDetails}>
                  <Link href={`/courses/${course.id}`}>
                    <h2>{courseTitle}</h2>
                  </Link>
                  <p>{course.instructor}</p>
                  <span>{course.rating} ★ · {course.reviews} đánh giá</span>
                </div>
                <div className={styles.itemActions}>
                  <strong>{course.price}</strong>
                  <button
                    type="button"
                    onClick={() => removeCourse(course.id)}
                    aria-label={`Xóa ${courseTitle} khỏi giỏ hàng`}
                  >
                    Xóa
                  </button>
                </div>
              </article>
              );
            })}
          </>
        )}
      </section>

      {cartCourses.length > 0 && (
        <aside className={styles.summary}>
          <h2>Tổng cộng</h2>
          <p className={styles.subtotal}>
            <span>Tạm tính</span>
            <strong>{formatPrice(subtotal)}</strong>
          </p>
          <button
            className={styles.primaryLink}
            type="button"
            onClick={continueToCheckout}
            disabled={selectedCourseIds.length === 0}
          >
            Tiếp tục thanh toán
          </button>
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
