"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "../../i18n/language-provider";
import { submitStudentRefundRequest } from "../../lib/admin-store";
import {
  toCatalogCourseDetails,
  useCatalogCourses,
  useStoredInstructorCourses,
} from "../../lib/use-catalog-courses";
import { getCourseLessons } from "../../lib/course-lessons";
import { getOrderApprovalStatus } from "../../lib/student-store";
import { useAdminStore } from "../../lib/use-admin-store";
import { useAuthSession } from "../../lib/use-auth-session";
import { useStudentStore } from "../../lib/use-student-store";
import styles from "./my-courses.module.css";

export default function MyCoursesContent() {
  const searchParams = useSearchParams();
  const checkoutParam = searchParams.get("checkout");
  const checkoutComplete =
    checkoutParam === "success" || checkoutParam === "pending";
  const { t } = useLanguage();
  const auth = useAuthSession();
  const courses = useCatalogCourses();
  const storedCourses = useStoredInstructorCourses();
  const { store: adminStore } = useAdminStore();
  const { store, error } = useStudentStore();

  const [refundingKey, setRefundingKey] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  if (!store && !error) {
    return (
      <p className={styles.status} role="status">
        Đang tải khóa học...
      </p>
    );
  }

  const purchases = (store?.purchases ?? [])
    .map((purchase) => {
      const course = courses.find((item) => item.id === purchase.courseId);
      const order = store?.orders.find((o) => o.id === purchase.orderId);
      const orderStatus = order ? getOrderApprovalStatus(order) : "approved";
      return { purchase, course, order, orderStatus };
    })
    .filter((item) => item.course !== undefined)
    .reverse();

  const handleSubmitRefund = (input: {
    orderId: string;
    courseTitle: string;
    amount: number;
  }) => {
    if (!refundReason.trim()) {
      setActionError("Vui lòng nhập lý do yêu cầu hoàn tiền.");
      return;
    }

    try {
      submitStudentRefundRequest({
        orderId: input.orderId,
        maDonHangCode: input.orderId.toUpperCase(),
        tenHocVien: auth.user?.name || "Học viên",
        emailHocVien: auth.user?.email || "student@udemy-demo.vn",
        tenKhoaHoc: input.courseTitle,
        lyDo: refundReason,
        soTienHoan: input.amount,
      });
      setRefundingKey(null);
      setRefundReason("");
      setActionError("");
      setActionMessage(
        `Đã gửi yêu cầu hoàn tiền cho "${input.courseTitle}" tới Admin kiểm duyệt.`,
      );
    } catch (refundErr) {
      setActionError(
        refundErr instanceof Error
          ? refundErr.message
          : "Không thể gửi yêu cầu hoàn tiền.",
      );
    }
  };

  return (
    <div className={styles.content}>
      {checkoutComplete && (
        <p className={styles.success} role="status">
          Đơn hàng đã được gửi thành công và đang chờ Admin phê duyệt trong mục{" "}
          <strong>Quản lý đơn hàng</strong>. Khóa học sẽ mở khóa ngay khi Admin xác nhận.
        </p>
      )}
      {actionMessage && (
        <p className={styles.success} role="status">
          {actionMessage}
        </p>
      )}
      {(error || actionError) && (
        <p className={styles.error} role="alert">
          {actionError || error}
        </p>
      )}

      {purchases.length === 0 && !error ? (
        <section className={styles.empty}>
          <h2>Bạn chưa có khóa học nào</h2>
          <p>
            Khóa học sẽ xuất hiện tại đây sau khi bạn đặt mua và được Admin xác nhận đơn hàng.
          </p>
          <Link className={styles.primaryLink} href="/courses">
            Khám phá khóa học
          </Link>
        </section>
      ) : (
        <section className={styles.courseList} aria-label="Khóa học đã mua">
          {purchases.map(({ purchase, course, order, orderStatus }) => {
            if (!course || !store) {
              return null;
            }

            const courseTitle = course.customTitle ?? t(course.titleKey);
            const itemKey = purchase.orderId + course.id;
            const storedCourse = storedCourses.find(
              (item) => String(item.id) === String(course.id),
            );
            const details = storedCourse
              ? toCatalogCourseDetails(storedCourse)
              : undefined;
            const lessonCount = getCourseLessons(course.id, details).length;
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

            const hasPendingRefund = adminStore?.refunds.some(
              (r) =>
                r.orderId === purchase.orderId &&
                r.tenKhoaHoc === courseTitle &&
                r.trangThai === "ChoDuyet",
            );

            return (
              <article className={styles.course} key={itemKey}>
                <Link
                  className={styles.cover}
                  href={
                    orderStatus === "approved"
                      ? `/learn/${course.id}`
                      : `/courses/${course.id}`
                  }
                  style={{ backgroundImage: `url("${course.image}")` }}
                  aria-label={courseTitle}
                >
                  <span>{course.mark}</span>
                </Link>
                <div className={styles.courseInfo}>
                  <p className={styles.instructor}>{course.instructor}</p>
                  <h2>{courseTitle}</h2>

                  {orderStatus === "pending" && (
                    <>
                      <span className={styles.pendingBadge}>
                        Chờ Admin duyệt đơn ({purchase.orderId.toUpperCase()})
                      </span>
                      <p className={styles.pendingNote}>
                        Đơn hàng đang chờ Quản trị viên xác nhận thanh toán tại trang Quản lý đơn hàng.
                      </p>
                    </>
                  )}

                  {orderStatus === "rejected" && (
                    <>
                      <span className={styles.rejectedBadge}>
                        Đơn hàng bị từ chối hoặc đã hoàn tiền
                      </span>
                      <div className={styles.actionRow}>
                        <Link
                          className={styles.primaryLink}
                          href={`/courses/${course.id}`}
                        >
                          Xem lại & Đăng ký mới
                        </Link>
                      </div>
                    </>
                  )}

                  {orderStatus === "approved" && (
                    <>
                      <div
                        className={styles.progressTrack}
                        role="progressbar"
                        aria-label={`Tiến độ ${courseTitle}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent}
                      >
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <p className={styles.progressLabel}>
                        {completedCount} / {lessonCount} bài học · {percent}%
                      </p>
                      <div className={styles.actionRow}>
                        <Link
                          className={styles.primaryLink}
                          href={`/learn/${course.id}`}
                        >
                          {percent > 0 ? "Tiếp tục học" : "Bắt đầu học"}
                        </Link>
                        {!hasPendingRefund ? (
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => {
                              setRefundingKey(
                                refundingKey === itemKey ? null : itemKey,
                              );
                              setRefundReason("");
                              setActionError("");
                            }}
                          >
                            Yêu cầu hoàn tiền
                          </button>
                        ) : (
                          <span className={styles.pendingBadge}>
                            Đang chờ duyệt hoàn tiền
                          </span>
                        )}
                      </div>

                      {refundingKey === itemKey && (
                        <div className={styles.refundForm}>
                          <input
                            type="text"
                            placeholder="Nhập lý do yêu cầu hoàn tiền..."
                            value={refundReason}
                            onChange={(e) => setRefundReason(e.target.value)}
                          />
                          <div className={styles.refundActions}>
                            <button
                              type="button"
                              className={styles.primaryLink}
                              onClick={() =>
                                handleSubmitRefund({
                                  orderId: purchase.orderId,
                                  courseTitle,
                                  amount:
                                    order && order.courseIds.length === 1
                                      ? order.total
                                      : course.priceAmount,
                                })
                              }
                            >
                              Gửi yêu cầu
                            </button>
                            <button
                              type="button"
                              className={styles.secondaryButton}
                              onClick={() => setRefundingKey(null)}
                            >
                              Hủy
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
