"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "../../i18n/language-provider";
import { ensureUserInAdminStore } from "../../lib/admin-store";
import {
  placeDemoOrder,
  removeCourseFromCart,
  setStudentOrderStatus,
} from "../../lib/student-store";
import { useAuthSession } from "../../lib/use-auth-session";
import { useCatalogCourses } from "../../lib/use-catalog-courses";
import { useStudentStore } from "../../lib/use-student-store";
import { getFriendlyApiErrorMessage } from "../../services/api";
import {
  createOrderApi,
  createVnpayPaymentApi,
  getAvailableCouponsApi,
  validateCouponApi,
  type AvailableCoupon,
} from "../../services/payments-api";
import {
  VNPAY_PENDING_STORAGE_KEY,
  type PendingVnpayStorage,
} from "../checkout/checkout-content";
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
  const auth = useAuthSession();
  const courses = useCatalogCourses();
  const { store, error: loadError } = useStudentStore();

  const [actionError, setActionError] = useState("");
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[]>([]);
  const initializedSelection = useRef(false);

  const [availableCoupons, setAvailableCoupons] = useState<AvailableCoupon[]>(
    [],
  );
  const [couponInput, setCouponInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const error = actionError || loadError || "";

  useEffect(() => {
    let cancelled = false;
    getAvailableCouponsApi()
      .then((list) => {
        if (!cancelled) {
          setAvailableCoupons(list);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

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
  const discount = appliedCode ? Math.min(subtotal, appliedDiscount) : 0;
  const finalTotal = Math.max(0, subtotal - discount);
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

  const handleApplyCoupon = async (overrideCode?: string) => {
    const code = (overrideCode ?? couponInput).trim().toUpperCase();
    if (!code) {
      setAppliedCode(null);
      setAppliedDiscount(0);
      setActionError("Vui lòng nhập mã giảm giá.");
      return;
    }
    if (auth.status !== "signed-in") {
      setActionError("Vui lòng đăng nhập để kiểm tra và áp dụng mã giảm giá.");
      return;
    }

    setActionError("");
    setIsValidatingCoupon(true);
    try {
      const res = await validateCouponApi({
        maCode: code,
        maKhoaHocIds: selectedCourseIds,
      });
      const isValid = res.hopLe ?? res.valid ?? true;
      if (!isValid) {
        setAppliedCode(null);
        setAppliedDiscount(0);
        setActionError(res.message || `Mã giảm giá ${code} không hợp lệ.`);
        return;
      }

      const rawDiscount =
        Number(res.soTienGiam ?? res.discountAmount ?? 0) || 0;
      const computedDiscount =
        rawDiscount > 0
          ? rawDiscount
          : res.loaiGiamGia === "PhanTram" && res.giaTriGiam
            ? Math.round((subtotal * res.giaTriGiam) / 100)
            : Number(res.giaTriGiam ?? 0) || 0;

      setCouponInput(code);
      setAppliedCode(res.maCode ?? res.coupon?.maCode ?? code);
      setAppliedDiscount(Math.min(subtotal, Math.max(0, computedDiscount)));
    } catch (err) {
      setAppliedCode(null);
      setAppliedDiscount(0);
      setActionError(
        getFriendlyApiErrorMessage(err, `Không thể áp dụng mã ${code}.`),
      );
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const continueToCheckout = async () => {
    if (selectedCourseIds.length === 0) return;
    setActionError("");

    if (auth.status !== "signed-in" || !auth.user) {
      router.push("/login?redirect=/cart");
      return;
    }

    setIsCheckingOut(true);
    try {
      const order = await createOrderApi({
        maKhoaHocIds: selectedCourseIds,
        ...(appliedCode ? { maCode: appliedCode } : {}),
      });

      const orderTotal = Number(order.tongThanhToan ?? finalTotal) || 0;

      let localOrderId: string | undefined;
      try {
        ensureUserInAdminStore({
          hoTen: auth.user.name,
          email: auth.user.email,
          vaiTro: "HocVien",
        });

        const updatedStore = placeDemoOrder({
          subtotal: Number(order.tongTienGoc ?? subtotal) || subtotal,
          discount: Number(order.soTienGiam ?? discount) || discount,
          total: orderTotal,
          couponCode: appliedCode,
          courseIds: selectedCourseIds,
          buyerName: auth.user.name,
          buyerEmail: auth.user.email,
          paymentMethod: "VNPAY",
          paymentRef: order.maDonHangCode || String(order.maDonHang),
          billingCountry: "Việt Nam",
          status:
            orderTotal === 0 || order.trangThai === "DaThanhToan"
              ? "approved"
              : "pending",
        });
        localOrderId = updatedStore.orders[updatedStore.orders.length - 1]?.id;
      } catch {
        // Bỏ qua nếu khóa học đã tồn tại trong store cục bộ
      }

      if (orderTotal === 0 || order.trangThai === "DaThanhToan") {
        if (localOrderId) {
          setStudentOrderStatus(
            localOrderId,
            "approved",
            order.maDonHangCode || String(order.maDonHang),
          );
        }
        router.push("/my-courses?checkout=success");
        return;
      }

      const vnpayRes = await createVnpayPaymentApi({
        maDonHangCode: order.maDonHangCode,
        maDonHang: order.maDonHang,
        bankCode: "NCB",
        locale: "vn",
      });

      const gatewayUrl = vnpayRes.paymentUrl || vnpayRes.urlThanhToan || "";
      if (!gatewayUrl) {
        setActionError("Máy chủ không trả về đường dẫn thanh toán VNPay.");
        setIsCheckingOut(false);
        return;
      }

      const maGiaoDich = vnpayRes.maGiaoDich || order.maDonHangCode;

      const pendingMeta: PendingVnpayStorage = {
        maGiaoDich,
        maDonHang: order.maDonHang,
        maDonHangCode: order.maDonHangCode,
        localOrderId,
        courseIds: selectedCourseIds,
        total: orderTotal,
      };
      window.localStorage.setItem(
        VNPAY_PENDING_STORAGE_KEY,
        JSON.stringify(pendingMeta),
      );

      // Chuyển hướng thẳng sang cổng thanh toán VNPay thật (paymentUrl)
      window.location.assign(gatewayUrl);
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể tạo đơn hàng hoặc chuyển tới cổng thanh toán VNPay.",
        ),
      );
      setIsCheckingOut(false);
    }
  };

  if (!store && !error) {
    return (
      <p className={styles.status} role="status">
        Đang tải giỏ hàng...
      </p>
    );
  }

  return (
    <div className={styles.layout}>
      <section className={styles.items} aria-label="Khóa học trong giỏ hàng">
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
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
                    <span>
                      {course.rating} ★ · {course.reviews} đánh giá
                    </span>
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
          {appliedCode && (
            <p
              className={styles.subtotal}
              style={{ marginTop: -8, color: "#176b3a" }}
            >
              <span>Mã {appliedCode}</span>
              <strong>-{formatPrice(discount)}</strong>
            </p>
          )}
          <p
            className={styles.subtotal}
            style={{
              paddingTop: 10,
              borderTop: "1px solid #e4e7ec",
              fontWeight: 800,
              fontSize: 16,
            }}
          >
            <span>Thanh toán VNPay</span>
            <strong>{formatPrice(finalTotal)}</strong>
          </p>

          <div style={{ marginBottom: 14 }}>
            <label
              htmlFor="cart-coupon-input"
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 700,
                marginBottom: 6,
              }}
            >
              Mã giảm giá
            </label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                id="cart-coupon-input"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Nhập mã (vd: SALE20)"
                style={{
                  minWidth: 0,
                  flex: 1,
                  minHeight: 38,
                  padding: "0 10px",
                  border: "1px solid #6a6f73",
                  fontSize: 13,
                }}
              />
              <button
                type="button"
                disabled={isValidatingCoupon}
                onClick={() => void handleApplyCoupon()}
                style={{
                  padding: "0 12px",
                  border: "1px solid #5624d0",
                  background: "#fff",
                  color: "#5624d0",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                {isValidatingCoupon ? "..." : "Áp dụng"}
              </button>
            </div>
            {availableCoupons.length > 0 && (
              <div
                style={{
                  marginTop: 8,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                {availableCoupons.slice(0, 3).map((cp) => (
                  <button
                    key={cp.maCode}
                    type="button"
                    onClick={() => void handleApplyCoupon(cp.maCode)}
                    style={{
                      padding: "2px 7px",
                      border: "1px dashed #5624d0",
                      background: "#f7f5ff",
                      color: "#5624d0",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {cp.maCode}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            className={styles.primaryLink}
            type="button"
            onClick={() => void continueToCheckout()}
            disabled={selectedCourseIds.length === 0 || isCheckingOut}
          >
            {isCheckingOut
              ? "Đang chuyển sang cổng VNPay..."
              : "Tiếp tục thanh toán"}
          </button>
          <Link className={styles.secondaryLink} href="/courses">
            Tiếp tục khám phá
          </Link>
        </aside>
      )}
    </div>
  );
}
