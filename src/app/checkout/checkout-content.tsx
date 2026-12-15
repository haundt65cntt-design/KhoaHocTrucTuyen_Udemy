"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import CreditCardOutlinedIcon from "@mui/icons-material/CreditCardOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import {
  CardCvcElement,
  CardExpiryElement,
  CardNumberElement,
  Elements,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe, type Stripe, type StripeError } from "@stripe/stripe-js";
import { useLanguage } from "../../i18n/language-provider";
import {
  ensureUserInAdminStore,
  incrementCouponUsage,
  type AdminCouponRecord,
} from "../../lib/admin-store";
import { courses, type Course } from "../../lib/course-catalog";
import { placeDemoOrder } from "../../lib/student-store";
import { useAdminStore } from "../../lib/use-admin-store";
import { useAuthSession } from "../../lib/use-auth-session";
import { useStudentStore } from "../../lib/use-student-store";
import styles from "./checkout.module.css";

const COUNTRY_OPTIONS = [
  { label: "Việt Nam", code: "VN" },
  { label: "Singapore", code: "SG" },
  { label: "Hoa Kỳ", code: "US" },
  { label: "Nhật Bản", code: "JP" },
  { label: "Hàn Quốc", code: "KR" },
];

const STRIPE_ELEMENT_OPTIONS = {
  style: {
    base: {
      fontSize: "14px",
      color: "#1c1d1f",
      fontFamily: "Arial, Helvetica, sans-serif",
      "::placeholder": { color: "#6a6f73" },
    },
    invalid: { color: "#b91c1c" },
  },
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Không thể hoàn tất đơn hàng. Vui lòng thử lại.";
}

function translateStripeError(stripeError: StripeError): string {
  const declineCode = stripeError.decline_code || "";
  const code = stripeError.code || "";

  if (declineCode === "insufficient_funds") {
    return "Thẻ không đủ số dư để thực hiện giao dịch này.";
  }
  if (declineCode === "lost_card" || declineCode === "stolen_card") {
    return "Thẻ đã bị từ chối do hạn chế bảo mật. Vui lòng dùng thẻ khác.";
  }
  if (code === "card_declined" || declineCode === "generic_decline") {
    return "Thẻ của bạn đã bị ngân hàng từ chối. Vui lòng kiểm tra lại hoặc thử thẻ khác.";
  }
  if (code === "incorrect_cvc" || code === "invalid_cvc") {
    return "Mã bảo mật CVC/CVV không chính xác.";
  }
  if (code === "expired_card") {
    return "Thẻ đã hết hạn sử dụng. Vui lòng kiểm tra lại ngày hết hạn.";
  }
  if (code === "incorrect_number" || code === "invalid_number") {
    return "Số thẻ không hợp lệ. Vui lòng kiểm tra lại số thẻ của bạn.";
  }
  if (code === "invalid_expiry_month" || code === "invalid_expiry_year") {
    return "Ngày hết hạn thẻ không hợp lệ.";
  }
  if (code === "incomplete_number") {
    return "Vui lòng nhập đầy đủ số thẻ.";
  }
  if (code === "incomplete_expiry") {
    return "Vui lòng nhập đầy đủ ngày hết hạn thẻ (MM/YY).";
  }
  if (code === "incomplete_cvc") {
    return "Vui lòng nhập đầy đủ mã bảo mật CVC/CVV.";
  }
  if (code === "processing_error") {
    return "Có lỗi khi xử lý giao dịch thẻ. Vui lòng thử lại sau ít phút.";
  }
  if (code === "authentication_required") {
    return "Giao dịch yêu cầu xác thực 3D Secure nhưng chưa hoàn tất.";
  }

  return stripeError.message
    ? `Thanh toán không thành công: ${stripeError.message}`
    : "Thanh toán thẻ qua Stripe thất bại. Vui lòng kiểm tra thông tin thẻ.";
}

function computeCouponDiscount(
  coupon: AdminCouponRecord,
  subtotal: number,
): number {
  if (coupon.loaiGiamGia === "TienMat") {
    return Math.min(subtotal, Math.max(0, coupon.giaTriGiam));
  }
  const raw = Math.round((subtotal * coupon.giaTriGiam) / 100);
  if (coupon.giamToiDa !== null && coupon.giamToiDa > 0) {
    return Math.min(subtotal, raw, coupon.giamToiDa);
  }
  return Math.min(subtotal, raw);
}

function CardBrandBadges() {
  return (
    <div className={styles.cardBrandRow} aria-hidden="true">
      <span className={`${styles.cardBrandBadge} ${styles.brandVisa}`}>VISA</span>
      <span className={`${styles.cardBrandBadge} ${styles.brandMc}`}>MC</span>
      <span className={`${styles.cardBrandBadge} ${styles.brandAmex}`}>AMEX</span>
      <span className={`${styles.cardBrandBadge} ${styles.brandDiscover}`}>DISC</span>
      <span className={`${styles.cardBrandBadge} ${styles.brandJcb}`}>JCB</span>
    </div>
  );
}

type CheckoutFormBodyProps = {
  stripeEnabled: boolean;
  checkoutCourses: Course[];
  subtotal: number;
  originalSubtotal: number;
  catalogDiscount: number;
  catalogDiscountPercent: number;
  discount: number;
  total: number;
  couponInput: string;
  appliedCode: string | null;
  onCouponInputChange: (val: string) => void;
  onApplyCoupon: () => void;
  error: string;
  setActionError: (msg: string) => void;
  accountName: string;
};

function CheckoutFormBody({
  stripeEnabled,
  checkoutCourses,
  subtotal,
  originalSubtotal,
  catalogDiscount,
  catalogDiscountPercent,
  discount,
  total,
  couponInput,
  appliedCode,
  onCouponInputChange,
  onApplyCoupon,
  error,
  setActionError,
  accountName,
}: CheckoutFormBodyProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const stripe = useStripe();
  const elements = useElements();

  const [paymentMethod, setPaymentMethod] = useState<"STRIPE" | "VNPAY">(
    "STRIPE",
  );
  const [vnpayBankCode, setVnpayBankCode] = useState("");
  const [countryCode, setCountryCode] = useState("VN");
  const [receiptEmail, setReceiptEmail] = useState("");
  const [cardHolderName, setCardHolderName] = useState("");
  const [saveCard, setSaveCard] = useState(false);

  const [cardNumberComplete, setCardNumberComplete] = useState(false);
  const [cardExpiryComplete, setCardExpiryComplete] = useState(false);
  const [cardCvcComplete, setCardCvcComplete] = useState(false);
  const [stripeFieldError, setStripeFieldError] = useState("");

  const [fallbackCardNumber, setFallbackCardNumber] = useState("");
  const [fallbackExpiry, setFallbackExpiry] = useState("");
  const [fallbackCvc, setFallbackCvc] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedCountry =
    COUNTRY_OPTIONS.find((item) => item.code === countryCode) ??
    COUNTRY_OPTIONS[0];

  const completePaidOrder = (paymentRef: string) => {
    const cleanEmail = receiptEmail.trim();
    const cleanName = cardHolderName.trim() || accountName;

    ensureUserInAdminStore({
      hoTen: cleanName,
      email: cleanEmail,
      vaiTro: "HocVien",
    });

    const updatedStore = placeDemoOrder({
      subtotal,
      discount,
      total,
      couponCode: appliedCode,
      courseIds: checkoutCourses.map((course) => course.id),
      buyerName: cleanName,
      buyerEmail: cleanEmail,
      paymentMethod: "STRIPE",
      paymentRef,
      billingCountry: selectedCountry.label,
      status: "approved",
    });

    if (appliedCode && appliedCode !== "HOC10") {
      incrementCouponUsage(appliedCode);
    }

    const latestOrder = updatedStore.orders[updatedStore.orders.length - 1];
    const query = new URLSearchParams({
      orderId: latestOrder?.id ?? "",
      paymentIntent: paymentRef,
      email: cleanEmail,
    });
    router.push(`/checkout/success?${query.toString()}`);
  };

  const handlePayClick = async () => {
    setActionError("");
    const cleanEmail = receiptEmail.trim();
    const cleanName = cardHolderName.trim();

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setActionError(
        "Vui lòng nhập Email nhận thông báo & hóa đơn hợp lệ.",
      );
      return;
    }

    if (paymentMethod === "VNPAY") {
      setIsSubmitting(true);
      try {
        ensureUserInAdminStore({
          hoTen: accountName,
          email: cleanEmail,
          vaiTro: "HocVien",
        });

        const updatedStore = placeDemoOrder({
          subtotal,
          discount,
          total,
          couponCode: appliedCode,
          courseIds: checkoutCourses.map((course) => course.id),
          buyerName: accountName,
          buyerEmail: cleanEmail,
          paymentMethod: "VNPAY",
          paymentRef: "VNPAY-PENDING",
          billingCountry: selectedCountry.label,
          status: "pending",
        });

        if (appliedCode && appliedCode !== "HOC10") {
          incrementCouponUsage(appliedCode);
        }

        const pendingOrder = updatedStore.orders[updatedStore.orders.length - 1];
        const response = await fetch("/api/vnpay/create-payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: pendingOrder.id,
            amount: total,
            orderInfo: `Thanh toan ${checkoutCourses.length} khoa hoc Udemy (${pendingOrder.id})`,
            bankCode: vnpayBankCode,
            locale: "vn",
          }),
        });

        const data = (await response.json()) as {
          paymentUrl?: string;
          error?: string;
        };

        if (!response.ok || !data.paymentUrl) {
          setActionError(
            data.error || "Không thể khởi tạo cổng thanh toán VNPAY.",
          );
          setIsSubmitting(false);
          return;
        }

        window.location.assign(data.paymentUrl);
      } catch (vnpError) {
        setActionError(getErrorMessage(vnpError));
        setIsSubmitting(false);
      }
      return;
    }

    if (!cleanName) {
      setActionError("Vui lòng nhập Tên trên thẻ trước khi thanh toán.");
      return;
    }

    if (stripeEnabled) {
      if (stripeFieldError) {
        setActionError(stripeFieldError);
        return;
      }
      if (!cardNumberComplete || !cardExpiryComplete || !cardCvcComplete) {
        setActionError(
          "Vui lòng nhập đầy đủ Số thẻ, Ngày hết hạn và mã CVC/CVV hợp lệ.",
        );
        return;
      }
      if (!stripe || !elements) {
        setActionError("Cổng thanh toán Stripe đang khởi tạo, vui lòng thử lại.");
        return;
      }
      const cardNumberElement = elements.getElement(CardNumberElement);
      if (!cardNumberElement) {
        setActionError("Không tìm thấy trường nhập số thẻ Stripe.");
        return;
      }

      setIsSubmitting(true);
      try {
        const intentResponse = await fetch("/api/stripe/payment-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: total,
            courseIds: checkoutCourses.map((c) => c.id),
            courseTitles: checkoutCourses.map((c) => t(c.titleKey)),
            buyerName: cleanName,
            buyerEmail: cleanEmail,
            billingCountry: selectedCountry.label,
            couponCode: appliedCode,
          }),
        });

        const intentData = (await intentResponse.json()) as {
          clientSecret?: string;
          paymentIntentId?: string;
          error?: string;
        };

        if (!intentResponse.ok || !intentData.clientSecret) {
          setActionError(
            intentData.error || "Không thể khởi tạo giao dịch với Stripe.",
          );
          setIsSubmitting(false);
          return;
        }

        const confirmResult = await stripe.confirmCardPayment(
          intentData.clientSecret,
          {
            payment_method: {
              card: cardNumberElement,
              billing_details: {
                name: cleanName,
                email: cleanEmail,
                address: {
                  country: selectedCountry.code,
                },
              },
            },
          },
        );

        if (confirmResult.error) {
          setActionError(translateStripeError(confirmResult.error));
          setIsSubmitting(false);
          return;
        }

        if (confirmResult.paymentIntent?.status !== "succeeded") {
          setActionError(
            "Giao dịch chưa được xác nhận thành công. Vui lòng thử lại.",
          );
          setIsSubmitting(false);
          return;
        }

        const paymentIntentId =
          confirmResult.paymentIntent.id ||
          intentData.paymentIntentId ||
          `pi_${Date.now()}`;
        completePaidOrder(paymentIntentId);
      } catch (payError) {
        setActionError(getErrorMessage(payError));
        setIsSubmitting(false);
      }
      return;
    }

    // Local validation fallback when Stripe keys are absent from .env
    const digits = fallbackCardNumber.replace(/\s+/g, "");
    if (digits.length < 13 || !/^\d+$/.test(digits)) {
      setActionError("Số thẻ không hợp lệ. Vui lòng nhập đúng 16 chữ số trên thẻ.");
      return;
    }
    if (!/^\d{2}\s*\/\s*\d{2}$/.test(fallbackExpiry.trim())) {
      setActionError("Vui lòng nhập ngày hết hạn theo định dạng MM/YY.");
      return;
    }
    if (!/^\d{3,4}$/.test(fallbackCvc.trim())) {
      setActionError("Vui lòng nhập mã CVC/CVV gồm 3 hoặc 4 chữ số.");
      return;
    }

    setIsSubmitting(true);
    try {
      completePaidOrder(
        `STRIPE-DEMO-${digits.slice(-4)}-${Date.now().toString().slice(-5)}`,
      );
    } catch (orderError) {
      setActionError(getErrorMessage(orderError));
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.layout}>
      <div className={styles.leftColumn}>
        <h1 className={styles.pageTitle}>Thanh toán</h1>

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
              {COUNTRY_OPTIONS.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.label}
                </option>
              ))}
            </select>
          </div>
          <p className={styles.taxNote}>
            Theo quy định của pháp luật, Udemy có nghĩa vụ thu các loại thuế giao dịch áp dụng cho các giao dịch mua hàng được thực hiện tại một số khu vực thuế nhất định.
          </p>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHeaderRow}>
            <h2 className={styles.sectionTitle}>Phương thức thanh toán</h2>
            <span className={styles.secureLabel}>
              An toàn và được mã hóa <LockOutlinedIcon />
            </span>
          </div>

          <div className={styles.cardPanel} role="radiogroup" aria-label="Phương thức thanh toán">
            <button
              type="button"
              role="radio"
              aria-checked={paymentMethod === "STRIPE"}
              className={styles.cardPanelHeader}
              onClick={() => {
                setPaymentMethod("STRIPE");
                setActionError("");
              }}
            >
              <div className={styles.cardHeaderLeft}>
                <span className={styles.radioCircle} aria-hidden="true">
                  {paymentMethod === "STRIPE" && (
                    <span className={styles.radioCircleDot} />
                  )}
                </span>
                <span className={styles.cardMethodTitle}>
                  <CreditCardOutlinedIcon fontSize="small" />
                  Thẻ
                </span>
              </div>
              <CardBrandBadges />
            </button>

            {paymentMethod === "STRIPE" && (
              <div className={styles.cardPanelBody}>
                <div className={styles.cardField}>
                  <label htmlFor="card-number-input">Số thẻ</label>
                  {stripeEnabled ? (
                    <div className={styles.stripeElementBox}>
                      <CardNumberElement
                        options={{
                          ...STRIPE_ELEMENT_OPTIONS,
                          showIcon: true,
                          placeholder: "1234 5678 9012 3456",
                        }}
                        onChange={(event) => {
                          setCardNumberComplete(event.complete);
                          setStripeFieldError(
                            event.error ? translateStripeError(event.error) : "",
                          );
                        }}
                      />
                    </div>
                  ) : (
                    <input
                      id="card-number-input"
                      className={styles.cardInput}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="1234 5678 9012 3456"
                      value={fallbackCardNumber}
                      onChange={(e) => setFallbackCardNumber(e.target.value)}
                    />
                  )}
                </div>

                <div className={styles.cardInputRow}>
                  <div className={styles.cardField}>
                    <label htmlFor="card-expiry-input">Ngày hết hạn</label>
                    {stripeEnabled ? (
                      <div className={styles.stripeElementBox}>
                        <CardExpiryElement
                          options={{
                            ...STRIPE_ELEMENT_OPTIONS,
                            placeholder: "MM/YY",
                          }}
                          onChange={(event) => {
                            setCardExpiryComplete(event.complete);
                            setStripeFieldError(
                              event.error ? translateStripeError(event.error) : "",
                            );
                          }}
                        />
                      </div>
                    ) : (
                      <input
                        id="card-expiry-input"
                        className={styles.cardInput}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="MM/YY"
                        value={fallbackExpiry}
                        onChange={(e) => setFallbackExpiry(e.target.value)}
                      />
                    )}
                  </div>

                  <div className={styles.cardField}>
                    <label htmlFor="card-cvc-input">CVC/CVV</label>
                    {stripeEnabled ? (
                      <div className={styles.stripeElementBox}>
                        <CardCvcElement
                          options={{
                            ...STRIPE_ELEMENT_OPTIONS,
                            placeholder: "CVC",
                          }}
                          onChange={(event) => {
                            setCardCvcComplete(event.complete);
                            setStripeFieldError(
                              event.error ? translateStripeError(event.error) : "",
                            );
                          }}
                        />
                      </div>
                    ) : (
                      <input
                        id="card-cvc-input"
                        className={styles.cardInput}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="CVC"
                        value={fallbackCvc}
                        onChange={(e) => setFallbackCvc(e.target.value)}
                      />
                    )}
                  </div>
                </div>

                <div className={styles.cardField}>
                  <label htmlFor="receipt-email">
                    Email nhận thông báo & hóa đơn
                  </label>
                  <input
                    id="receipt-email"
                    className={styles.cardInput}
                    type="email"
                    required
                    autoComplete="off"
                    placeholder="name@example.com"
                    value={receiptEmail}
                    onChange={(e) => setReceiptEmail(e.target.value)}
                  />
                </div>

                <div className={styles.cardField}>
                  <label htmlFor="card-holder-name">Tên trên thẻ</label>
                  <input
                    id="card-holder-name"
                    className={styles.cardInput}
                    type="text"
                    required
                    autoComplete="off"
                    placeholder="Tên trên thẻ"
                    value={cardHolderName}
                    onChange={(e) => setCardHolderName(e.target.value)}
                  />
                </div>

                <label className={styles.saveCardCheckbox}>
                  <input
                    type="checkbox"
                    checked={saveCard}
                    onChange={(e) => setSaveCard(e.target.checked)}
                  />
                  <span>Lưu thẻ này cẩn thận để sử dụng cho lần mua hàng sau.</span>
                </label>

                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}
              </div>
            )}

            <div className={styles.paymentDivider}>
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === "VNPAY"}
                className={styles.cardPanelHeader}
                onClick={() => {
                  setPaymentMethod("VNPAY");
                  setActionError("");
                }}
              >
                <div className={styles.cardHeaderLeft}>
                  <span className={styles.radioCircle} aria-hidden="true">
                    {paymentMethod === "VNPAY" && (
                      <span className={styles.radioCircleDot} />
                    )}
                  </span>
                  <span className={styles.cardMethodTitle}>
                    <span className={styles.vnpayBadge}>VNPAY</span>
                    Cổng thanh toán VNPAY
                  </span>
                </div>
                <span className={styles.vnpaySubTag}>VNPAY-QR · ATM nội địa</span>
              </button>

              {paymentMethod === "VNPAY" && (
                <div className={styles.cardPanelBody}>
                  <div className={styles.cardField}>
                    <label htmlFor="vnpay-email">
                      Email nhận thông báo & hóa đơn
                    </label>
                    <input
                      id="vnpay-email"
                      className={styles.cardInput}
                      type="email"
                      required
                      autoComplete="off"
                      placeholder="name@example.com"
                      value={receiptEmail}
                      onChange={(e) => setReceiptEmail(e.target.value)}
                    />
                  </div>

                  <div className={styles.cardField}>
                    <label htmlFor="vnpay-bank-code">
                      Hình thức thanh toán qua VNPAY
                    </label>
                    <select
                      id="vnpay-bank-code"
                      className={styles.countrySelect}
                      value={vnpayBankCode}
                      onChange={(e) => setVnpayBankCode(e.target.value)}
                    >
                      <option value="">Chọn trên cổng thanh toán VNPAY</option>
                      <option value="VNPAYQR">Ứng dụng hỗ trợ VNPAY-QR</option>
                      <option value="VNBANK">Thẻ ATM / Tài khoản ngân hàng nội địa</option>
                      <option value="INTCARD">Thẻ thanh toán quốc tế qua VNPAY</option>
                    </select>
                  </div>

                  <div className={styles.vnpayHintBox}>
                    Bạn sẽ được chuyển sang cổng thanh toán VNPAY an toàn để quét mã QR hoặc nhập thông tin thẻ ngân hàng nội địa. Khóa học sẽ được mở ngay sau khi giao dịch thành công.
                  </div>

                  {error && (
                    <p className={styles.error} role="alert">
                      {error}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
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
                    <strong>{t(course.titleKey)}</strong>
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
                onChange={(event) => onCouponInputChange(event.target.value)}
                placeholder="Nhập HOC10, UDEMY10, WELCOME50K"
                autoComplete="off"
              />
              <button type="button" onClick={onApplyCoupon}>
                Áp dụng
              </button>
            </div>
            {appliedCode && (
              <p className={styles.success} role="status">
                Đã áp dụng mã {appliedCode}: giảm {formatPrice(discount)}.
              </p>
            )}
          </div>

          <p className={styles.legalNote}>
            Bằng việc hoàn tất giao dịch mua hàng, bạn đồng ý với{" "}
            <Link href="/courses">các Điều khoản sử dụng này</Link>.
          </p>

          <button
            className={styles.primaryButton}
            type="button"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            onClick={handlePayClick}
          >
            <LockOutlinedIcon fontSize="small" />
            <span>
              {isSubmitting
                ? "Đang xử lý thanh toán..."
                : `Thanh toán ${formatPrice(total)}`}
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

export default function CheckoutContent() {
  const searchParams = useSearchParams();
  const auth = useAuthSession();
  const { store: adminStore } = useAdminStore();
  const { store, error: loadError } = useStudentStore();

  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [stripePromise, setStripePromise] =
    useState<Promise<Stripe | null> | null>(null);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [actionError, setActionError] = useState("");
  const error = actionError || loadError || "";

  useEffect(() => {
    let isMounted = true;
    fetch("/api/stripe/payment-intent")
      .then((res) => res.json())
      .then((data: { configured?: boolean; publishableKey?: string | null }) => {
        if (!isMounted) return;
        if (data.configured && data.publishableKey) {
          setStripeConfigured(true);
          setStripePromise(loadStripe(data.publishableKey));
        } else {
          setStripeConfigured(false);
          setStripePromise(null);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setStripeConfigured(false);
        setStripePromise(null);
      });

    return () => {
      isMounted = false;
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
        .map((courseId) => courses.find((course) => course.id === courseId))
        .filter(
          (course): course is (typeof courses)[number] => course !== undefined,
        ),
    [targetCourseIds],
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

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCode(null);
      setAppliedDiscount(0);
      setActionError("Vui lòng nhập mã giảm giá.");
      return;
    }

    if (code === "HOC10") {
      setAppliedCode("HOC10");
      setAppliedDiscount(Math.round(subtotal * 0.1));
      setActionError("");
      return;
    }

    const adminCoupon = adminStore?.coupons.find(
      (item) => item.maCode.toUpperCase() === code,
    );
    if (!adminCoupon) {
      setAppliedCode(null);
      setAppliedDiscount(0);
      setActionError(
        "Mã không hợp lệ. Hãy thử HOC10 hoặc mã giảm giá từ Admin (ví dụ: UDEMY10, WELCOME50K).",
      );
      return;
    }

    if (!adminCoupon.dangHoatDong) {
      setAppliedCode(null);
      setAppliedDiscount(0);
      setActionError(`Mã ${adminCoupon.maCode} hiện đang tạm ngừng áp dụng.`);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    if (today < adminCoupon.ngayBatDau || today > adminCoupon.ngayKetThuc) {
      setAppliedCode(null);
      setAppliedDiscount(0);
      setActionError(
        `Mã ${adminCoupon.maCode} chỉ có hiệu lực từ ${adminCoupon.ngayBatDau} đến ${adminCoupon.ngayKetThuc}.`,
      );
      return;
    }

    if (
      adminCoupon.soLuongSuDung !== null &&
      adminCoupon.soLanDaSuDung >= adminCoupon.soLuongSuDung
    ) {
      setAppliedCode(null);
      setAppliedDiscount(0);
      setActionError(`Mã ${adminCoupon.maCode} đã hết lượt sử dụng.`);
      return;
    }

    if (subtotal < adminCoupon.donHangToiThieu) {
      setAppliedCode(null);
      setAppliedDiscount(0);
      setActionError(
        `Đơn hàng tối thiểu ${formatPrice(adminCoupon.donHangToiThieu)} để dùng mã ${adminCoupon.maCode}.`,
      );
      return;
    }

    const nextDiscount = computeCouponDiscount(adminCoupon, subtotal);
    setAppliedCode(adminCoupon.maCode);
    setAppliedDiscount(nextDiscount);
    setActionError("");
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

  return (
    <Elements stripe={stripePromise}>
      <CheckoutFormBody
        stripeEnabled={stripeConfigured && stripePromise !== null}
        checkoutCourses={checkoutCourses}
        subtotal={subtotal}
        originalSubtotal={originalSubtotal}
        catalogDiscount={catalogDiscount}
        catalogDiscountPercent={catalogDiscountPercent}
        discount={discount}
        total={total}
        couponInput={couponInput}
        appliedCode={appliedCode}
        onCouponInputChange={setCouponInput}
        onApplyCoupon={applyCoupon}
        error={error}
        setActionError={setActionError}
        accountName={auth.user?.name || "Học viên"}
      />
    </Elements>
  );
}
