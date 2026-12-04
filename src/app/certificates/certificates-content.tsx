"use client";

import Link from "next/link";
import WorkspacePremiumRoundedIcon from "@mui/icons-material/WorkspacePremiumRounded";
import { useLanguage } from "../../i18n/language-provider";
import { getEarnedCertificates } from "../../lib/course-certificates";
import { useStudentStore } from "../../lib/use-student-store";
import styles from "./certificates.module.css";

export default function CertificatesContent() {
  const { t } = useLanguage();
  const { store, error } = useStudentStore();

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

  const certificates = getEarnedCertificates(store);

  if (certificates.length === 0) {
    return (
      <section className={styles.empty}>
        <WorkspacePremiumRoundedIcon aria-hidden="true" />
        <h2>Chưa có chứng chỉ</h2>
        <p>
          Hoàn thành toàn bộ bài học trong một khóa học đã mua để nhận chứng chỉ demo.
        </p>
        <Link className={styles.primaryLink} href="/my-courses">
          Đi đến khóa học của tôi
        </Link>
      </section>
    );
  }

  return (
    <section className={styles.list} aria-label="Danh sách chứng chỉ đã đạt">
      {certificates.map(({ course, completedCount, lessons }) => (
        <article className={styles.card} key={course.id}>
          <div className={styles.icon}>
            <WorkspacePremiumRoundedIcon aria-hidden="true" />
          </div>
          <div className={styles.details}>
            <p>Đã hoàn thành {completedCount}/{lessons.length} bài học</p>
            <h2>{t(course.titleKey)}</h2>
            <span>{course.instructor}</span>
          </div>
          <Link
            className={styles.viewLink}
            href={`/certificates/${course.id}`}
            aria-label={`Xem chứng chỉ: ${t(course.titleKey)}`}
          >
            Xem chứng chỉ
          </Link>
        </article>
      ))}
    </section>
  );
}
