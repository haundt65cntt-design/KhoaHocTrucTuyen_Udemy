"use client";

import Link from "next/link";
import { useLanguage } from "../../../i18n/language-provider";
import { getCertificateEligibility } from "../../../lib/course-certificates";
import type { Course } from "../../../lib/course-catalog";
import { useProfileStore } from "../../../lib/use-profile-store";
import { useStudentStore } from "../../../lib/use-student-store";
import styles from "./certificate.module.css";

export default function CertificateDetail({ course }: { course: Course }) {
  const { t } = useLanguage();
  const { store, error } = useStudentStore();
  const { profile } = useProfileStore();

  if (!store && !error) {
    return <p className={styles.status} role="status">Đang tải chứng chỉ...</p>;
  }

  if (error) {
    return <p className={styles.error} role="alert">{error}</p>;
  }
  if (!store) {
    return (
      <p className={styles.error} role="alert">
        Không thể tải chứng chỉ. Vui lòng tải lại trang.
      </p>
    );
  }

  const eligibility = getCertificateEligibility(store, course.id);
  if (!eligibility.eligible || !eligibility.purchase) {
    return (
      <section className={styles.locked}>
        <h2>Chưa đủ điều kiện nhận chứng chỉ</h2>
        <p>
          Cần mua khóa học và hoàn thành tất cả {eligibility.lessons.length} bài học.
        </p>
        <Link
          className={styles.primaryLink}
          href={eligibility.purchase ? `/learn/${course.id}` : `/courses/${course.id}`}
        >
          {eligibility.purchase ? "Tiếp tục học" : "Xem khóa học"}
        </Link>
      </section>
    );
  }

  const recipientName = profile?.displayName.trim() || "Học viên Udemy";
  const completedAt = eligibility.progress?.completedAt;
  const completionDate = completedAt
    ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "long" }).format(
        new Date(completedAt),
      )
    : "Chưa ghi nhận";
  const certificateCode = `DEMO-${course.id}-${eligibility.purchase.orderId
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

      <article className={styles.certificate} aria-label="Chứng chỉ hoàn thành khóa học">
        <div className={styles.frame}>
          <div className={styles.brand}>udemy<span>.</span></div>
          <p className={styles.eyebrow}>CHỨNG NHẬN HOÀN THÀNH</p>
          <p className={styles.intro}>Chứng nhận học viên</p>
          <h2 className={styles.recipient}>{recipientName}</h2>
          <p className={styles.description}>đã hoàn thành khóa học trực tuyến</p>
          <h3 className={styles.courseTitle}>{t(course.titleKey)}</h3>
          <p className={styles.instructor}>Giảng viên: {course.instructor}</p>
          <div className={styles.rule} />
          <div className={styles.certificateMeta}>
            <p><span>Ngày hoàn thành</span><strong>{completionDate}</strong></p>
            <p><span>Mã chứng chỉ demo</span><strong>{certificateCode}</strong></p>
          </div>
          <p className={styles.demoStamp}>BẢN DEMO · KHÔNG PHẢI CHỨNG CHỈ ĐƯỢC KIỂM ĐỊNH</p>
        </div>
      </article>
      <p className={styles.downloadNote}>
        Chọn “In / Lưu PDF”, sau đó chọn “Lưu dưới dạng PDF” trong hộp thoại in của trình duyệt.
      </p>
    </div>
  );
}
