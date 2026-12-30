"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "../../../i18n/language-provider";
import { getCourseLessons } from "../../../lib/course-lessons";
import type { Course, CourseDetails } from "../../../lib/course-catalog";
import { getCoursePurchaseStatus } from "../../../lib/student-store";
import { useAuthSession } from "../../../lib/use-auth-session";
import { useProfileStore } from "../../../lib/use-profile-store";
import { useStudentStore } from "../../../lib/use-student-store";
import { getMyOrdersApi } from "../../../services/payments-api";
import styles from "./certificate.module.css";

export default function CertificateDetail({
  course,
  details,
}: {
  course: Course;
  details: CourseDetails;
}) {
  const { t } = useLanguage();
  const auth = useAuthSession();
  const { store, error } = useStudentStore();
  const { profile } = useProfileStore();
  const [backendOrderCode, setBackendOrderCode] = useState<string | null>(null);
  const [checkingOrder, setCheckingOrder] = useState(false);

  const localApproved =
    getCoursePurchaseStatus(store, course.id) === "approved";

  useEffect(() => {
    if (auth.status !== "signed-in" || localApproved) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setCheckingOrder(true);
      getMyOrdersApi(1, 50, "DaThanhToan")
        .then((res) => {
          if (cancelled) return;
          const matched = (res.items ?? []).find(
            (order) =>
              order.trangThai === "DaThanhToan" &&
              order.chiTietDonHang?.some((item) => item.maKhoaHoc === course.id),
          );
          if (matched) {
            setBackendOrderCode(matched.maDonHangCode);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setCheckingOrder(false);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [auth.status, course.id, localApproved]);

  if ((!store && !error) || checkingOrder) {
    return (
      <p className={styles.status} role="status">
        Đang tải chứng chỉ...
      </p>
    );
  }

  if (error) {
    return (
      <p className={styles.error} role="alert">
        {error}
      </p>
    );
  }
  if (!store) {
    return (
      <p className={styles.error} role="alert">
        Không thể tải chứng chỉ. Vui lòng tải lại trang.
      </p>
    );
  }

  const localPurchase = store.purchases.find((p) => p.courseId === course.id);
  const isPurchased = localApproved || Boolean(backendOrderCode);
  const lessons = getCourseLessons(course.id, details);
  const progress = store.progress.find((item) => item.courseId === course.id);
  const completedCount = lessons.filter((lesson) =>
    progress?.completedLessonIds.includes(lesson.id),
  ).length;
  const eligible =
    isPurchased && lessons.length > 0 && completedCount === lessons.length;

  if (!eligible) {
    return (
      <section className={styles.locked}>
        <h2>Chưa đủ điều kiện nhận chứng chỉ</h2>
        <p>
          Cần mua khóa học và xem hết toàn bộ {lessons.length} bài học để mở khóa
          chứng chỉ ({completedCount}/{lessons.length}).
        </p>
        <Link
          className={styles.primaryLink}
          href={isPurchased ? `/learn/${course.id}` : `/courses/${course.id}`}
        >
          {isPurchased ? "Tiếp tục học" : "Xem khóa học"}
        </Link>
      </section>
    );
  }

  const recipientName =
    auth.user?.name?.trim() ||
    profile?.displayName.trim() ||
    "Học viên Udemy";
  const courseTitle = course.customTitle ?? t(course.titleKey);
  const completedAt = progress?.completedAt;
  const completionDate = completedAt
    ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "long" }).format(
        new Date(completedAt),
      )
    : new Intl.DateTimeFormat("vi-VN", { dateStyle: "long" }).format(
        new Date(),
      );
  const orderRef =
    backendOrderCode ?? localPurchase?.orderId ?? String(course.id);
  const certificateCode = `UDEMY-${course.id}-${orderRef
    .slice(-8)
    .toUpperCase()}`;

  return (
    <div className={styles.content}>
      <div className={styles.actions}>
        <Link href="/certificates">← Danh sách chứng chỉ</Link>
        <Link href="/profile">Cập nhật tên trên chứng chỉ</Link>
        <button type="button" onClick={() => window.print()}>
          In / Lưu PDF
        </button>
      </div>

      <article
        className={styles.certificate}
        aria-label="Chứng chỉ hoàn thành khóa học"
      >
        <div className={styles.frame}>
          <div className={styles.brand}>
            udemy<span>.</span>
          </div>
          <p className={styles.eyebrow}>CHỨNG NHẬN HOÀN THÀNH</p>
          <p className={styles.intro}>Chứng nhận học viên</p>
          <h2 className={styles.recipient}>{recipientName}</h2>
          <p className={styles.description}>đã hoàn thành khóa học trực tuyến</p>
          <h3 className={styles.courseTitle}>{courseTitle}</h3>
          <p className={styles.instructor}>Giảng viên: {course.instructor}</p>
          <div className={styles.rule} />
          <div className={styles.certificateMeta}>
            <p>
              <span>Ngày hoàn thành</span>
              <strong>{completionDate}</strong>
            </p>
            <p>
              <span>Mã chứng chỉ</span>
              <strong>{certificateCode}</strong>
            </p>
          </div>
          <p className={styles.demoStamp}>CHỨNG NHẬN HOÀN THÀNH KHÓA HỌC</p>
        </div>
      </article>
      <p className={styles.downloadNote}>
        Chọn “In / Lưu PDF”, sau đó chọn “Lưu dưới dạng PDF” trong hộp thoại in
        của trình duyệt.
      </p>
    </div>
  );
}
