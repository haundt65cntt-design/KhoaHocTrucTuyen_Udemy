"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { useLanguage } from "../../i18n/language-provider";
import { ensureUserInAdminStore } from "../../lib/admin-store";
import type { Course } from "../../lib/course-catalog";
import {
  placeDemoOrder,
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
import styles from "./checkout.module.css";

const COUNTRY_OPTIONS = [
  { label: "Việt Nam", code: "VN" },
  { label: "Singapore", code: "SG" },
  { label: "Hoa Kỳ", code: "US" },
  { label: "Nhật Bản", code: "JP" },
  { label: "Hàn Quốc", code: "KR" },
];

export const VNPAY_PENDING_STORAGE_KEY = "udemy_vnpay_pending_tx";

export type PendingVnpayStorage = {
  maGiaoDich?: string;
  maDonHang?: number;
  maDonHangCode?: string;
  localOrderId?: string;
  courseIds: number[];
  total: number;
};

const formatPrice = (amount: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);

function parseOldPriceAmount(raw: string, fallback: number): number {
  const digits = raw.replace(/[^0-9]/g, "");
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export default function CheckoutContent() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const auth = useAuthSession();
  const catalogCourses = useCatalogCourses();
  const { store, error: loadError } = useStudentStore();

  const [countryCode, setCountryCode] = useState("VN");
  const [selectedGateway, setSelectedGateway] = useState<
    "vnpay" | "paypal" | "applepay"
  >("vnpay");
  const [vnpayBankCode, setVnpayBankCode] = useState("NCB");
  const [vnpayLocale, setVnpayLocale] = useState<"vn" | "en">("vn");

  const [availableCoupons, setAvailableCoupons] = useState<AvailableCoupon[]>(
    [],
  );
  const [couponInput, setCouponInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

  const [actionError, setActionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const courseIdsParam = searchParams.get("courseIds");

  const targetCourseIds = useMemo(() => {
    if (courseIdsParam !== null) {
      return courseIdsParam
        .split(",")
        .map((id) => id.trim())
        .filter((id) => id !== "")
        .map(Number)
        .filter((courseId) => Number.isSafeInteger(courseId) && courseId > 0);
    }
    return store?.cartCourseIds ?? [];
  }, [courseIdsParam, store]);

  const checkoutCourses = useMemo(
    () =>
      targetCourseIds
        .map((courseId) =>
          catalogCourses.find((course) => course.id === courseId),
        )
        .filter((course): course is Course => course !== undefined),
    [catalogCourses, targetCourseIds],
  );

  const originalSubtotal = checkoutCourses.reduce(
    (sum, course) => sum + parseOldPriceAmount(course.oldPrice, course.priceAmount),
    0,
  );
  const subtotal = checkoutCourses.reduce(
    (sum, course) => sum + course.priceAmount,
    0,
  );
  const catalogDiscount = Math.max(0, originalSubtotal - subtotal);
  const catalogDiscountPercent =
    originalSubtotal > 0
      ? Math.round((catalogDiscount / originalSubtotal) * 100)
      : 0;

  const discount = appliedCode ? Math.min(subtotal, appliedDiscount) : 0;
  const total = Math.max(0, subtotal - discount);

  const selectedCountry =
    COUNTRY_OPTIONS.find((item) => item.code === countryCode) ??
    COUNTRY_OPTIONS[0];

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
        maKhoaHocIds: targetCourseIds,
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

  const handleClearCoupon = () => {
    setCouponInput("");
    setAppliedCode(null);
    setAppliedDiscount(0);
    setActionError("");
  };

  const handleVnpayCheckout = async () => {
    setActionError("");

    if (auth.status !== "signed-in" || !auth.user) {
      setActionError("Vui lòng đăng nhập tài khoản học viên trước khi thanh toán.");
      return;
    }

    if (targetCourseIds.length === 0) {
      setActionError("Không có khóa học nào để thanh toán.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Bước 1: Tạo đơn hàng trên Backend (POST /orders)
      const order = await createOrderApi({
        maKhoaHocIds: targetCourseIds,
        ...(appliedCode ? { maCode: appliedCode } : {}),
      });

      const finalTotal = Number(order.tongThanhToan ?? total) || 0;

      // Đồng bộ đơn hàng vào store cục bộ để hiển thị xuyên suốt trên UI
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
          total: finalTotal,
          couponCode: appliedCode,
          courseIds: targetCourseIds,
          buyerName: auth.user.name,
          buyerEmail: auth.user.email,
          paymentMethod: "VNPAY",
          paymentRef: order.maDonHangCode || String(order.maDonHang),
          billingCountry: selectedCountry.label,
          status:
            finalTotal === 0 || order.trangThai === "DaThanhToan"
              ? "approved"
              : "pending",
        });
        localOrderId = updatedStore.orders[updatedStore.orders.length - 1]?.id;
      } catch {
        // Bỏ qua nếu khóa học đã tồn tại trong demo store
      }

      // Bước 2: Nếu đơn hàng 0đ hoặc backend đã tự động mở khóa học -> chuyển sang Khóa học của tôi
      if (finalTotal === 0 || order.trangThai === "DaThanhToan") {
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

      // Bước 3: Khởi tạo đường dẫn thanh toán VNPay (POST /payments/vnpay/create)
      const vnpayRes = await createVnpayPaymentApi({
        maDonHangCode: order.maDonHangCode,
        maDonHang: order.maDonHang,
        ...(vnpayBankCode ? { bankCode: vnpayBankCode } : {}),
        locale: vnpayLocale,
      });

      const gatewayUrl = vnpayRes.paymentUrl || vnpayRes.urlThanhToan || "";
      if (!gatewayUrl) {
        setActionError("Máy chủ không trả về đường dẫn thanh toán VNPay.");
        setIsSubmitting(false);
        return;
      }

      const maGiaoDich = vnpayRes.maGiaoDich || order.maDonHangCode;

      const pendingMeta: PendingVnpayStorage = {
        maGiaoDich,
        maDonHang: order.maDonHang,
        maDonHangCode: order.maDonHangCode,
        localOrderId,
        courseIds: targetCourseIds,
        total: finalTotal,
      };
      window.localStorage.setItem(
        VNPAY_PENDING_STORAGE_KEY,
        JSON.stringify(pendingMeta),
      );

      // Điều hướng thẳng sang cổng thanh toán VNPay thật (paymentUrl)
      window.location.assign(gatewayUrl);
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể tạo đơn hàng hoặc khởi tạo cổng thanh toán VNPay.",
        ),
      );
      setIsSubmitting(false);
    }
  };

  if (!store && !error) {
    return (
      <p className={styles.status} role="status">
        Đang tải đơn hàng...
      </p>
    );
  }

  if (checkoutCourses.length === 0) {
    return (
      <section className={styles.empty}>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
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

  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(
    `/checkout?courseIds=${targetCourseIds.join(",")}`,
  )}`;

  return (
    <div className={styles.layout}>
      <div className={styles.leftColumn}>
        <h1 className={styles.pageTitle}>Thanh toán</h1>

        {auth.status !== "signed-in" && (
          <div className={styles.error} role="alert">
            Bạn cần đăng nhập tài khoản học viên để tạo đơn hàng và thanh toán qua VNPay.{" "}
            <Link
              href={loginRedirectUrl}
              style={{ fontWeight: 700, textDecoration: "underline", color: "#5624d0" }}
            >
              Đăng nhập ngay
            </Link>
          </div>
        )}

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Địa chỉ thanh toán</h2>
          <div className={styles.fieldBlock}>
            <label htmlFor="billing-country">Quốc gia</label>
            <select
              id="billing-country"
              className={styles.countrySelect}
              value={countryCode}
              onChange={(event) => setCountryCode(event.target.value)}
            >
              {COUNTRY_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <p className={styles.taxNote}>
            Theo quy định hiện hành, thông tin thanh toán được xử lý bảo mật thông qua cổng thanh toán quốc gia VNPay.
          </p>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHeaderRow}>
            <h2 className={styles.sectionTitle}>Phương thức thanh toán</h2>
            <span className={styles.secureLabel}>
              An toàn và được mã hóa <LockOutlinedIcon fontSize="small" />
            </span>
          </div>

          <div className={styles.gatewayList}>
            {/* Cổng 1: VNPAY */}
            <div className={styles.gatewayItem}>
              <button
                type="button"
                className={styles.cardPanelHeader}
                aria-expanded={selectedGateway === "vnpay"}
                onClick={() => {
                  setSelectedGateway("vnpay");
                  setActionError("");
                }}
              >
                <div className={styles.cardHeaderLeft}>
                  <span
                    className={`${styles.radioCircle}${selectedGateway === "vnpay" ? ` ${styles.radioCircleActive}` : ""}`}
                    aria-hidden="true"
                  >
                    {selectedGateway === "vnpay" && (
                      <span className={styles.radioCircleDot} />
                    )}
                  </span>
                  <span className={styles.cardMethodTitle}>
                    <span className={styles.vnpayBadge}>VNPAY</span>
                    Cổng thanh toán VNPAY
                  </span>
                </div>
                <span className={styles.vnpaySubTag}>
                  VNPAY-QR · ATM nội địa · Thẻ quốc tế
                </span>
              </button>

              {selectedGateway === "vnpay" && (
                <div className={styles.cardPanelBody}>
                  <div className={styles.cardInputRow}>
                    <div className={styles.cardField}>
                      <label htmlFor="vnpay-bank-code">
                        Phương thức / Ngân hàng trên VNPay
                      </label>
                      <select
                        id="vnpay-bank-code"
                        className={styles.countrySelect}
                        value={vnpayBankCode}
                        onChange={(e) => setVnpayBankCode(e.target.value)}
                      >
                        <option value="NCB">Ngân hàng NCB</option>
                        <option value="">Chọn trực tiếp trên cổng VNPay</option>
                        <option value="VNPAYQR">Ứng dụng hỗ trợ VNPAY-QR</option>
                        <option value="VNBANK">
                          Thẻ ATM / Tài khoản ngân hàng nội địa
                        </option>
                        <option value="INTCARD">
                          Thẻ thanh toán quốc tế (Visa / Mastercard)
                        </option>
                      </select>
                    </div>

                    <div className={styles.cardField}>
                      <label htmlFor="vnpay-locale">
                        Ngôn ngữ giao diện VNPay
                      </label>
                      <select
                        id="vnpay-locale"
                        className={styles.countrySelect}
                        value={vnpayLocale}
                        onChange={(e) =>
                          setVnpayLocale(
                            e.target.value === "en" ? "en" : "vn",
                          )
                        }
                      >
                        <option value="vn">Tiếng Việt (vn)</option>
                        <option value="en">English (en)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Cổng 2: PayPal */}
            <div className={styles.gatewayItem}>
              <button
                type="button"
                className={styles.cardPanelHeader}
                aria-expanded={selectedGateway === "paypal"}
                onClick={() => {
                  setSelectedGateway("paypal");
                  setActionError("");
                }}
              >
                <div className={styles.cardHeaderLeft}>
                  <span
                    className={`${styles.radioCircle}${selectedGateway === "paypal" ? ` ${styles.radioCircleActive}` : ""}`}
                    aria-hidden="true"
                  >
                    {selectedGateway === "paypal" && (
                      <span className={styles.radioCircleDot} />
                    )}
                  </span>
                  <span className={styles.cardMethodTitle}>
                    <span className={styles.paypalBadge}>PayPal</span>
                    PayPal
                  </span>
                </div>
              </button>

              {selectedGateway === "paypal" && (
                <div className={styles.cardPanelBody}>
                  <p className={styles.gatewayDesc}>
                    Để hoàn tất giao dịch, hệ thống sẽ chuyển hướng bạn đến cổng
                    thanh toán an toàn của PayPal.
                  </p>
                </div>
              )}
            </div>

            {/* Cổng 3: Apple Pay */}
            <div className={styles.gatewayItem}>
              <button
                type="button"
                className={styles.cardPanelHeader}
                aria-expanded={selectedGateway === "applepay"}
                onClick={() => {
                  setSelectedGateway("applepay");
                  setActionError("");
                }}
              >
                <div className={styles.cardHeaderLeft}>
                  <span
                    className={`${styles.radioCircle}${selectedGateway === "applepay" ? ` ${styles.radioCircleActive}` : ""}`}
                    aria-hidden="true"
                  >
                    {selectedGateway === "applepay" && (
                      <span className={styles.radioCircleDot} />
                    )}
                  </span>
                  <span className={styles.cardMethodTitle}>
                    <span className={styles.applePayBadge}> Pay</span>
                    Apple Pay
                  </span>
                </div>
              </button>

              {selectedGateway === "applepay" && (
                <div className={styles.cardPanelBody}>
                  <p className={styles.gatewayDesc}>
                    Thanh toán nhanh chóng và bảo mật bằng Touch ID hoặc Face ID
                    qua Apple Pay trên thiết bị tương thích.
                  </p>
                </div>
              )}
            </div>
          </div>

          {error && (
            <p className={styles.error} style={{ marginTop: 12 }} role="alert">
              {error}
            </p>
          )}
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            Chi tiết đơn hàng ({checkoutCourses.length} món)
          </h2>
          <div className={styles.orderItems}>
            {checkoutCourses.map((course) => (
              <div className={styles.orderItem} key={course.id}>
                <div className={styles.orderItemLeft}>
                  <Image
                    className={styles.courseThumb}
                    src={course.image}
                    alt=""
                    width={56}
                    height={36}
                    unoptimized
                  />
                  <div className={styles.courseMeta}>
                    <strong>{course.customTitle ?? t(course.titleKey)}</strong>
                    <span>{course.instructor}</span>
                  </div>
                </div>
                <div className={styles.orderItemPrice}>
                  <strong>{course.price}</strong>
                  {course.oldPrice && <del>{course.oldPrice}</del>}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <aside className={styles.rightColumn}>
        <div className={styles.summaryCard}>
          <h2 className={styles.summaryTitle}>Tóm tắt đơn hàng</h2>

          <p className={styles.summaryLine}>
            <span>Giá gốc:</span>
            <span>{formatPrice(originalSubtotal)}</span>
          </p>
          {catalogDiscount > 0 && (
            <p className={`${styles.summaryLine} ${styles.summaryDiscount}`}>
              <span>Giảm giá ({catalogDiscountPercent}%):</span>
              <span>-{formatPrice(catalogDiscount)}</span>
            </p>
          )}
          {appliedCode && (
            <p className={`${styles.summaryLine} ${styles.summaryDiscount}`}>
              <span>Mã ưu đãi ({appliedCode}):</span>
              <span>-{formatPrice(discount)}</span>
            </p>
          )}

          <p className={styles.summaryTotal}>
            <span>Tổng cộng ({checkoutCourses.length} món):</span>
            <span>{formatPrice(total)}</span>
          </p>

          <div className={styles.couponBlock}>
            <label htmlFor="coupon-code">Mã giảm giá</label>
            <div className={styles.couponRow}>
              <input
                id="coupon-code"
                value={couponInput}
                onChange={(event) => setCouponInput(event.target.value)}
                placeholder="Nhập mã giảm giá (ví dụ: SALE20)"
                autoComplete="off"
              />
              <button
                type="button"
                disabled={isValidatingCoupon}
                onClick={() => void handleApplyCoupon()}
              >
                {isValidatingCoupon ? "Đang kiểm..." : "Áp dụng"}
              </button>
            </div>
            {appliedCode && (
              <p className={styles.success} role="status">
                Đã áp dụng mã {appliedCode}: giảm {formatPrice(discount)}.{" "}
                <button
                  type="button"
                  onClick={handleClearCoupon}
                  style={{
                    border: 0,
                    background: "transparent",
                    color: "#8b1e1e",
                    textDecoration: "underline",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  Gỡ mã
                </button>
              </p>
            )}
            {availableCoupons.length > 0 && (
              <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 6 }}>
                {availableCoupons.slice(0, 4).map((cp) => (
                  <button
                    key={cp.maCode}
                    type="button"
                    onClick={() => void handleApplyCoupon(cp.maCode)}
                    style={{
                      padding: "3px 8px",
                      border: "1px dashed #5624d0",
                      borderRadius: 4,
                      background: "#f7f5ff",
                      color: "#5624d0",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Dùng {cp.maCode}
                  </button>
                ))}
              </div>
            )}
          </div>

          <p className={styles.legalNote}>
            Bằng việc hoàn tất giao dịch mua hàng, bạn đồng ý với{" "}
            <Link href="/courses">các Điều khoản sử dụng này</Link>.
          </p>

          <button
            className={styles.primaryButton}
            type="button"
            disabled={isSubmitting || auth.status !== "signed-in"}
            aria-busy={isSubmitting}
            onClick={() => {
              if (total === 0 || selectedGateway === "vnpay") {
                void handleVnpayCheckout();
                return;
              }
              setActionError(
                `Cổng thanh toán ${selectedGateway === "paypal" ? "PayPal" : "Apple Pay"} đang được bảo trì trên môi trường thử nghiệm. Vui lòng chọn Cổng thanh toán VNPAY để thanh toán.`,
              );
            }}
          >
            <LockOutlinedIcon fontSize="small" />
            <span>
              {isSubmitting
                ? "Đang chuyển sang cổng VNPay..."
                : total === 0
                  ? "Đăng ký khóa học miễn phí"
                  : `Thanh toán ${formatPrice(total)} qua ${
                      selectedGateway === "vnpay"
                        ? "VNPAY"
                        : selectedGateway === "paypal"
                          ? "PayPal"
                          : "Apple Pay"
                    }`}
            </span>
          </button>

          <div className={styles.guaranteeBox}>
            <strong>Đảm bảo hoàn tiền trong 30 ngày</strong>
            Không hài lòng? Được hoàn tiền đầy đủ trong vòng 30 ngày. Đơn giản và dễ dàng!
          </div>
        </div>
      </aside>
    </div>
  );
}
