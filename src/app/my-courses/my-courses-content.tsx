"use client";

import { useEffect, useState } from "react";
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
import { getFriendlyApiErrorMessage } from "../../services/api";
import {
  getCourseSections,
  getSectionLessons,
} from "../../services/curriculum-api";
import {
  createRefundRequestApi,
  getMyOrdersApi,
  getMyRefundsApi,
  type BackendOrder,
  type BackendRefundRecord,
} from "../../services/payments-api";
import styles from "./my-courses.module.css";

export default function MyCoursesContent() {
  const searchParams = useSearchParams();
  const checkoutParam = searchParams.get("checkout");
  const checkoutComplete = checkoutParam === "success";
  const { t } = useLanguage();
  const auth = useAuthSession();
  const courses = useCatalogCourses({ includeDeleted: true });
  const storedCourses = useStoredInstructorCourses();
  const { store: adminStore } = useAdminStore();
  const { store, error } = useStudentStore();

  const [refundingKey, setRefundingKey] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);
  const [backendOrders, setBackendOrders] = useState<BackendOrder[]>([]);
  const [backendRefunds, setBackendRefunds] = useState<BackendRefundRecord[]>(
    [],
  );
  const [backendLessonCounts, setBackendLessonCounts] = useState<
    Record<number, number>
  >({});
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (auth.status !== "signed-in") {
      return;
    }
    let cancelled = false;
    Promise.all([
      getMyOrdersApi(1, 50, "DaThanhToan").catch(() => ({ items: [] })),
      getMyRefundsApi(1, 50).catch(() => ({ items: [] })),
    ]).then(async ([ordersRes, refundsRes]) => {
      if (cancelled) return;
      const orderItems = ordersRes.items ?? [];
      setBackendOrders(orderItems);
      setBackendRefunds(refundsRes.items ?? []);

      const uniqueCourseIds = Array.from(
        new Set(
          orderItems.flatMap((o) =>
            (o.chiTietDonHang ?? []).map((item) => item.maKhoaHoc),
          ),
        ),
      );
      if (uniqueCourseIds.length > 0) {
        const countEntries = await Promise.all(
          uniqueCourseIds.map(async (courseId) => {
            try {
              const sections = await getCourseSections(courseId);
              const lessonLists = await Promise.all(
                sections.map((sec) =>
                  getSectionLessons(sec.maChuongHoc).catch(() => []),
                ),
              );
              const total = lessonLists.reduce(
                (sum, arr) => sum + arr.length,
                0,
              );
              return [courseId, total] as const;
            } catch {
              return [courseId, 0] as const;
            }
          }),
        );
        if (!cancelled) {
          setBackendLessonCounts(Object.fromEntries(countEntries));
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [auth.status, auth.user?.id]);

  if (!store && !error) {
    return (
      <p className={styles.status} role="status">
        Đang tải khóa học...
      </p>
    );
  }

  const backendPurchaseItems = backendOrders.flatMap((bo) =>
    (bo.chiTietDonHang ?? [])
      .map((item) => {
        const course = courses.find((c) => c.id === item.maKhoaHoc);
        if (!course) return null;
        return {
          purchase: {
            courseId: item.maKhoaHoc,
            purchasedAt: bo.ngayTao || new Date().toISOString(),
            orderId: bo.maDonHangCode,
          },
          course,
          order: {
            id: bo.maDonHangCode,
            courseIds: (bo.chiTietDonHang ?? []).map((c) => c.maKhoaHoc),
            subtotal: Number(bo.tongTienGoc) || 0,
            discount: Number(bo.soTienGiam) || 0,
            total: Number(bo.tongThanhToan) || 0,
            couponCode: null,
            createdAt: bo.ngayTao || new Date().toISOString(),
            status: "approved" as const,
            paymentRef: bo.maDonHangCode,
          },
          orderStatus: "approved" as const,
          backendOrderId: bo.maDonHang,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null),
  );

  const backendCourseIds = new Set(
    backendPurchaseItems.map((item) => item.course.id),
  );

  const localPurchaseItems = (store?.purchases ?? [])
    .map((purchase) => {
      const course = courses.find((item) => item.id === purchase.courseId);
      const order = store?.orders.find((o) => o.id === purchase.orderId);
      const orderStatus = order ? getOrderApprovalStatus(order) : "approved";
      return {
        purchase,
        course,
        order,
        orderStatus,
        backendOrderId: undefined as number | undefined,
      };
    })
    .filter(
      (item): item is typeof item & { course: NonNullable<typeof item.course> } =>
        item.course !== undefined &&
        item.orderStatus !== "pending" &&
        !backendCourseIds.has(item.course.id),
    )
    .reverse();

  const purchases = [...backendPurchaseItems, ...localPurchaseItems];

  const handleSubmitRefund = async (input: {
    orderId: string;
    paymentRef?: string;
    backendOrderId?: number;
    courseId: number;
    courseTitle: string;
    amount: number;
  }) => {
    if (!refundReason.trim()) {
      setActionError("Vui lòng nhập lý do yêu cầu hoàn tiền.");
      return;
    }

    setActionError("");
    setActionMessage("");
    setIsSubmittingRefund(true);
    try {
      if (auth.status === "signed-in") {
        let ordersToCheck = backendOrders;
        if (!input.backendOrderId && ordersToCheck.length === 0) {
          const fresh = await getMyOrdersApi(1, 50, "DaThanhToan").catch(
            () => ({ items: [] }),
          );
          ordersToCheck = fresh.items ?? [];
          setBackendOrders(ordersToCheck);
        }

        const matchedOrder =
          (input.backendOrderId
            ? ordersToCheck.find((o) => o.maDonHang === input.backendOrderId)
            : undefined) ??
          ordersToCheck.find(
            (o) =>
              input.paymentRef &&
              o.maDonHangCode.toUpperCase() === input.paymentRef.toUpperCase(),
          ) ??
          ordersToCheck.find((o) =>
            o.chiTietDonHang?.some((item) => item.maKhoaHoc === input.courseId),
          );

        if (!matchedOrder) {
          setActionError(
            `Không tìm thấy đơn hàng đã thanh toán trên máy chủ cho "${input.courseTitle}". Khóa học này chỉ có trong dữ liệu demo cũ của trình duyệt.`,
          );
          setIsSubmittingRefund(false);
          return;
        }

        const createdRefund = await createRefundRequestApi({
          maDonHang: matchedOrder.maDonHang,
          lyDo: refundReason.trim(),
        });
        setBackendRefunds((prev) => [createdRefund, ...prev]);

        try {
          submitStudentRefundRequest({
            orderId: input.orderId,
            maDonHangCode: matchedOrder.maDonHangCode,
            tenHocVien: auth.user?.name || "Học viên",
            emailHocVien: auth.user?.email || "student@udemy-demo.vn",
            tenKhoaHoc: input.courseTitle,
            lyDo: refundReason,
            soTienHoan: input.amount,
          });
        } catch {
          // Bỏ qua nếu đã ghi cục bộ trước đó
        }
      } else {
        submitStudentRefundRequest({
          orderId: input.orderId,
          maDonHangCode: input.paymentRef || input.orderId.toUpperCase(),
          tenHocVien: "Học viên",
          emailHocVien: "student@udemy-demo.vn",
          tenKhoaHoc: input.courseTitle,
          lyDo: refundReason,
          soTienHoan: input.amount,
        });
      }

      setRefundingKey(null);
      setRefundReason("");
      setActionMessage(
        `Đã gửi yêu cầu hoàn tiền cho "${input.courseTitle}" tới Admin kiểm duyệt.`,
      );
    } catch (refundErr) {
      setActionError(
        getFriendlyApiErrorMessage(
          refundErr,
          "Không thể gửi yêu cầu hoàn tiền lên máy chủ.",
        ),
      );
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  return (
    <div className={styles.content}>
      {checkoutComplete && (
        <p className={styles.success} role="status">
          Thanh toán thành công! Khóa học đã được mở khóa và sẵn sàng để bạn bắt đầu học.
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
            Khóa học sẽ xuất hiện tại đây sau khi bạn hoàn tất thanh toán.
          </p>
          <Link className={styles.primaryLink} href="/courses">
            Khám phá khóa học
          </Link>
        </section>
      ) : (
        <section className={styles.courseList} aria-label="Khóa học đã mua">
          {purchases.map(({ purchase, course, order, orderStatus, backendOrderId }) => {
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
            const localLessonCount = getCourseLessons(course.id, details).length;
            const backendCount = backendLessonCounts[course.id] ?? 0;
            const lessonCount =
              backendCount > 0 ? backendCount : localLessonCount;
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

            const matchedOrder =
              backendOrders.find(
                (o) =>
                  order?.paymentRef &&
                  o.maDonHangCode.toUpperCase() ===
                    order.paymentRef.toUpperCase(),
              ) ??
              backendOrders.find((o) =>
                o.chiTietDonHang?.some((item) => item.maKhoaHoc === course.id),
              );

            const hasPendingRefund =
              auth.status === "signed-in"
                ? backendRefunds.some(
                    (r) =>
                      r.trangThai === "ChoDuyet" &&
                      ((matchedOrder && r.maDonHang === matchedOrder.maDonHang) ||
                        r.donHang?.chiTietDonHang?.some(
                          (item) => item.maKhoaHoc === course.id,
                        )),
                  )
                : Boolean(
                    adminStore?.refunds.some(
                      (r) =>
                        r.orderId === purchase.orderId &&
                        r.tenKhoaHoc === courseTitle &&
                        r.trangThai === "ChoDuyet",
                    ),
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
                              disabled={isSubmittingRefund}
                              onClick={() =>
                                void handleSubmitRefund({
                                  orderId: purchase.orderId,
                                  paymentRef: order?.paymentRef,
                                  backendOrderId,
                                  courseId: course.id,
                                  courseTitle,
                                  amount:
                                    order && order.courseIds.length === 1
                                      ? order.total
                                      : course.priceAmount,
                                })
                              }
                            >
                              {isSubmittingRefund ? "Đang gửi..." : "Gửi yêu cầu"}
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
