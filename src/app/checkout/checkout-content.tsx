"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "../../i18n/language-provider";
import { courses } from "../../lib/course-catalog";
import {
  placeDemoOrder,
} from "../../lib/student-store";
import { useStudentStore } from "../../lib/use-student-store";
import styles from "./checkout.module.css";

const formatPrice = (amount: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Không thể hoàn tất đơn hàng. Vui lòng thử lại.";
}

export default function CheckoutContent() {
  const router = useRouter();
  const { t } = useLanguage();
  const { store, error: loadError } = useStudentStore();
  const [couponInput, setCouponInput] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [actionError, setActionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const error = actionError || loadError || "";

  const checkoutCourses = useMemo(
    () =>
      (store?.cartCourseIds ?? [])
        .map((courseId) => courses.find((course) => course.id === courseId))
        .filter((course) => course !== undefined),
    [store],
  );

  const subtotal = checkoutCourses.reduce(
    (total, course) => total + course.priceAmount,
    0,
  );
  const discount = couponApplied ? Math.round(subtotal * 0.1) : 0;
  const total = subtotal - discount;

  const applyCoupon = () => {
    if (couponInput.trim().toUpperCase() !== "HOC10") {
      setCouponApplied(false);
      setActionError("Mã không hợp lệ. Hãy thử mã HOC10 để giảm 10%.");
      return;
    }
    setCouponApplied(true);
    setActionError("");
  };

  const confirmOrder = () => {
    setIsSubmitting(true);
    setActionError("");
    try {
      placeDemoOrder({
        subtotal,
        discount,
        total,
        couponCode: couponApplied ? "HOC10" : null,
      });
      router.push("/my-courses?checkout=success");
    } catch (orderError) {
      setActionError(getErrorMessage(orderError));
      setIsSubmitting(false);
    }
  };

  if (!store && !error) {
    return <p className={styles.status} role="status">Đang tải đơn hàng...</p>;
  }

  if (checkoutCourses.length === 0) {
    return (
      <section className={styles.empty}>
        {error ? (
          <p className={styles.error} role="alert">{error}</p>
        ) : (
          <>
            <h2>Chưa có khóa học để thanh toán</h2>
            <p>Thêm khóa học vào giỏ hàng trước khi tiếp tục.</p>
            <Link className={styles.primaryLink} href="/cart">
              Quay lại giỏ hàng
            </Link>
          </>
        )}
      </section>
    );
  }

  return (
    <div className={styles.layout}>
      <section className={styles.orderPanel}>
        <h2>Đơn hàng của bạn</h2>
        <ul className={styles.courseList}>
          {checkoutCourses.map((course) => (
            <li key={course.id}>
              <span>{t(course.titleKey)}</span>
              <strong>{course.price}</strong>
            </li>
          ))}
        </ul>

        <div className={styles.coupon}>
          <label htmlFor="coupon-code">Mã giảm giá</label>
          <div>
            <input
              id="coupon-code"
              value={couponInput}
              onChange={(event) => setCouponInput(event.target.value)}
              placeholder="Nhập HOC10"
              autoComplete="off"
            />
            <button type="button" onClick={applyCoupon}>
              Áp dụng
            </button>
          </div>
          {couponApplied && (
            <p className={styles.success} role="status">
              Đã áp dụng mã HOC10: giảm 10%.
            </p>
          )}
        </div>
      </section>

      <aside className={styles.summary}>
        <h2>Tóm tắt thanh toán</h2>
        <p><span>Tạm tính</span><strong>{formatPrice(subtotal)}</strong></p>
        {couponApplied && (
          <p><span>Giảm giá</span><strong>-{formatPrice(discount)}</strong></p>
        )}
        <p className={styles.total}><span>Tổng tiền</span><strong>{formatPrice(total)}</strong></p>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button
          className={styles.primaryButton}
          type="button"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          onClick={confirmOrder}
        >
          {isSubmitting ? "Đang xử lý..." : "Xác nhận đơn hàng demo"}
        </button>
        <p className={styles.demoNote}>
          Prototype frontend: không thu tiền và không gửi dữ liệu thanh toán.
        </p>
      </aside>
    </div>
  );
}
