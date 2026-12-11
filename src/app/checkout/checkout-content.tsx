"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { useLanguage } from "../../i18n/language-provider";
import {
  incrementCouponUsage,
  type AdminCouponRecord,
} from "../../lib/admin-store";
import {
  placeDemoOrder,
  type StudentPaymentMethod,
} from "../../lib/student-store";
import { useAdminStore } from "../../lib/use-admin-store";
import { useAuthSession } from "../../lib/use-auth-session";
import { useCatalogCourses } from "../../lib/use-catalog-courses";
import { useStudentStore } from "../../lib/use-student-store";
import styles from "./checkout.module.css";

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

const BANK_ACCOUNTS: Record<string, { name: string; accountNo: string }> = {
  VCB: { name: "Vietcombank (VCB)", accountNo: "1029 8866 9999" },
  TCB: { name: "Techcombank (TCB)", accountNo: "1903 7755 8888" },
  MB: { name: "MB Bank (MB)", accountNo: "0888 6699 2026" },
  BIDV: { name: "BIDV", accountNo: "2151 0004 5678" },
  ACB: { name: "ACB", accountNo: "8899 1122 3344" },
};

function StylizedQr({ accent, label }: { accent: string; label: string }) {
  return (
    <div className={styles.qrCard}>
      <svg
        width="124"
        height="124"
        viewBox="0 0 29 29"
        role="img"
        aria-label={`Mã QR ${label}`}
      >
        <rect width="29" height="29" fill="#ffffff" />
        {/* Corner finder squares */}
        <rect x="1" y="1" width="7" height="7" fill="none" stroke={accent} strokeWidth="1.5" />
        <rect x="3" y="3" width="3" height="3" fill={accent} />
        <rect x="21" y="1" width="7" height="7" fill="none" stroke={accent} strokeWidth="1.5" />
        <rect x="23" y="3" width="3" height="3" fill={accent} />
        <rect x="1" y="21" width="7" height="7" fill="none" stroke={accent} strokeWidth="1.5" />
        <rect x="3" y="23" width="3" height="3" fill={accent} />
        {/* Deterministic QR matrix cells */}
        <path
          fill="#1c1d1f"
          d="M10 2h2v2h-2zm4 0h3v2h-3zm-4 4h2v3h-2zm4 1h2v2h-2zm3-1h2v3h-2zm-9 4h3v2H8zm5 0h2v2h-2zm4 0h3v2h-3zm5 0h2v3h-2zM2 12h3v2H2zm5 1h2v3H7zm4 0h3v2h-3zm5 1h2v2h-2zm4-1h2v2h-2zm4 1h3v2h-3zM2 16h2v2H2zm4 1h3v2H6zm5-1h2v3h-2zm4 1h2v2h-2zm4 0h3v2h-3zm5-1h2v2h-2zM10 21h2v2h-2zm4 0h3v2h-3zm5 1h2v2h-2zm4-1h3v2h-3zM10 25h3v2h-3zm5 0h2v2h-2zm4 1h3v1h-3zm4-1h2v2h-2z"
        />
        <circle cx="14.5" cy="14.5" r="2.2" fill={accent} />
      </svg>
      <span>{label}</span>
    </div>
  );
}

export default function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const auth = useAuthSession();
  const courses = useCatalogCourses();
  const { store: adminStore } = useAdminStore();
  const { store, error: loadError } = useStudentStore();

  const [billingCountry, setBillingCountry] = useState("Việt Nam");
  const [paymentMethod, setPaymentMethod] =
    useState<StudentPaymentMethod>("MOMO");
  const [selectedBank, setSelectedBank] = useState("VCB");
  const [walletPhone, setWalletPhone] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [actionError, setActionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const error = actionError || loadError || "";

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
    [courses, targetCourseIds],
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

  const transferNote = `UDEMY ${checkoutCourses.map((c) => c.id).join("")}`;
  const activeBank = BANK_ACCOUNTS[selectedBank] ?? BANK_ACCOUNTS.VCB;

  const copyText = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setCopiedField(null);
    }
  };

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

  const confirmOrder = () => {
    setIsSubmitting(true);
    setActionError("");
    const fallbackRef =
      paymentMethod === "BANK"
        ? `${selectedBank}-${Date.now().toString().slice(-6)}`
        : `${paymentMethod}-${Date.now().toString().slice(-6)}`;

    try {
      placeDemoOrder({
        subtotal,
        discount,
        total,
        couponCode: appliedCode,
        courseIds: checkoutCourses.map((course) => course.id),
        buyerName: auth.user?.name || "Học viên",
        buyerEmail: auth.user?.email || "student@udemy-demo.vn",
        paymentMethod,
        paymentRef: paymentRef.trim() || fallbackRef,
        billingCountry,
      });
      if (appliedCode && appliedCode !== "HOC10") {
        incrementCouponUsage(appliedCode);
      }
      router.push("/my-courses?checkout=pending");
    } catch (orderError) {
      setActionError(getErrorMessage(orderError));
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
              value={billingCountry}
              onChange={(event) => setBillingCountry(event.target.value)}
            >
              <option value="Việt Nam">Việt Nam</option>
              <option value="Singapore">Singapore</option>
              <option value="Hoa Kỳ">Hoa Kỳ</option>
              <option value="Nhật Bản">Nhật Bản</option>
              <option value="Hàn Quốc">Hàn Quốc</option>
            </select>
          </div>
          <p className={styles.taxNote}>
            Theo quy định của pháp luật, Udemy áp dụng hóa đơn điện tử và lưu giữ thông tin thanh toán theo quy định tại quốc gia cư trú của bạn.
          </p>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHeaderRow}>
            <h2 className={styles.sectionTitle}>Phương thức thanh toán</h2>
            <span className={styles.secureLabel}>
              An toàn và được mã hóa <LockOutlinedIcon />
            </span>
          </div>

          <div
            className={styles.paymentAccordion}
            role="radiogroup"
            aria-label="Chọn phương thức thanh toán"
          >
            {/* Ví MoMo */}
            <div
              className={styles.paymentOption}
              data-active={paymentMethod === "MOMO"}
            >
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === "MOMO"}
                className={styles.paymentHeader}
                onClick={() => setPaymentMethod("MOMO")}
              >
                <span className={styles.paymentHeaderLeft}>
                  <span className={styles.radioCircle} aria-hidden="true">
                    {paymentMethod === "MOMO" && (
                      <span className={styles.radioCircleDot} />
                    )}
                  </span>
                  <span className={`${styles.gatewayMark} ${styles.markMomo}`}>
                    MoMo
                  </span>
                  <span className={styles.paymentName}>Ví điện tử MoMo</span>
                </span>
                <span className={styles.bankTag}>QR / App MoMo</span>
              </button>

              {paymentMethod === "MOMO" && (
                <div className={styles.paymentBody}>
                  <div className={styles.paymentGrid}>
                    <StylizedQr accent="#a50064" label="Quét bằng MoMo" />
                    <div className={styles.paymentDetails}>
                      <p className={styles.paymentHint}>
                        Mở ứng dụng <strong>MoMo</strong> → Quét mã QR bên cạnh hoặc chuyển tiền tới ví đối tác Udemy Vietnam với đúng nội dung giao dịch.
                      </p>
                      <div className={styles.transferBox}>
                        <div className={styles.transferRow}>
                          <span>Số tiền thanh toán</span>
                          <strong>{formatPrice(total)}</strong>
                        </div>
                        <div className={styles.transferRow}>
                          <span>Nội dung chuyển tiền</span>
                          <span className={styles.transferValueWrap}>
                            <code>{transferNote}</code>
                            <button
                              type="button"
                              className={styles.copyButton}
                              onClick={() => copyText("momo-note", transferNote)}
                            >
                              {copiedField === "momo-note"
                                ? "Đã chép"
                                : "Sao chép"}
                            </button>
                          </span>
                        </div>
                      </div>
                      <div className={styles.inputGrid}>
                        <div className={styles.inputField}>
                          <label htmlFor="momo-phone">Số điện thoại MoMo</label>
                          <input
                            id="momo-phone"
                            type="tel"
                            placeholder="Ví dụ: 0912 345 678"
                            value={walletPhone}
                            onChange={(e) => setWalletPhone(e.target.value)}
                          />
                        </div>
                        <div className={styles.inputField}>
                          <label htmlFor="momo-ref">Mã giao dịch MoMo (nếu có)</label>
                          <input
                            id="momo-ref"
                            type="text"
                            placeholder="Ví dụ: MOMO48291033"
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Ví ZaloPay */}
            <div
              className={styles.paymentOption}
              data-active={paymentMethod === "ZALOPAY"}
            >
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === "ZALOPAY"}
                className={styles.paymentHeader}
                onClick={() => setPaymentMethod("ZALOPAY")}
              >
                <span className={styles.paymentHeaderLeft}>
                  <span className={styles.radioCircle} aria-hidden="true">
                    {paymentMethod === "ZALOPAY" && (
                      <span className={styles.radioCircleDot} />
                    )}
                  </span>
                  <span className={`${styles.gatewayMark} ${styles.markZalo}`}>
                    ZaloPay
                  </span>
                  <span className={styles.paymentName}>Ví điện tử ZaloPay</span>
                </span>
                <span className={styles.bankTag}>Zalo / ZaloPay QR</span>
              </button>

              {paymentMethod === "ZALOPAY" && (
                <div className={styles.paymentBody}>
                  <div className={styles.paymentGrid}>
                    <StylizedQr accent="#0068ff" label="Quét bằng ZaloPay" />
                    <div className={styles.paymentDetails}>
                      <p className={styles.paymentHint}>
                        Mở ứng dụng <strong>ZaloPay</strong> hoặc mục Quét QR trên <strong>Zalo</strong> để thanh toán nhanh đơn hàng.
                      </p>
                      <div className={styles.transferBox}>
                        <div className={styles.transferRow}>
                          <span>Số tiền thanh toán</span>
                          <strong>{formatPrice(total)}</strong>
                        </div>
                        <div className={styles.transferRow}>
                          <span>Mã đơn thanh toán</span>
                          <span className={styles.transferValueWrap}>
                            <code>{transferNote}</code>
                            <button
                              type="button"
                              className={styles.copyButton}
                              onClick={() => copyText("zalo-note", transferNote)}
                            >
                              {copiedField === "zalo-note"
                                ? "Đã chép"
                                : "Sao chép"}
                            </button>
                          </span>
                        </div>
                      </div>
                      <div className={styles.inputGrid}>
                        <div className={styles.inputField}>
                          <label htmlFor="zalo-phone">Số điện thoại ZaloPay</label>
                          <input
                            id="zalo-phone"
                            type="tel"
                            placeholder="Ví dụ: 0987 654 321"
                            value={walletPhone}
                            onChange={(e) => setWalletPhone(e.target.value)}
                          />
                        </div>
                        <div className={styles.inputField}>
                          <label htmlFor="zalo-ref">Mã giao dịch ZaloPay (nếu có)</label>
                          <input
                            id="zalo-ref"
                            type="text"
                            placeholder="Ví dụ: ZLP99102481"
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Chuyển khoản Ngân hàng */}
            <div
              className={styles.paymentOption}
              data-active={paymentMethod === "BANK"}
            >
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === "BANK"}
                className={styles.paymentHeader}
                onClick={() => setPaymentMethod("BANK")}
              >
                <span className={styles.paymentHeaderLeft}>
                  <span className={styles.radioCircle} aria-hidden="true">
                    {paymentMethod === "BANK" && (
                      <span className={styles.radioCircleDot} />
                    )}
                  </span>
                  <span className={`${styles.gatewayMark} ${styles.markBank}`}>
                    BANK
                  </span>
                  <span className={styles.paymentName}>
                    Chuyển khoản Ngân hàng (VietQR)
                  </span>
                </span>
                <span className={styles.bankTagList} aria-hidden="true">
                  <span className={styles.bankTag}>VCB</span>
                  <span className={styles.bankTag}>TCB</span>
                  <span className={styles.bankTag}>MB</span>
                  <span className={styles.bankTag}>BIDV</span>
                </span>
              </button>

              {paymentMethod === "BANK" && (
                <div className={styles.paymentBody}>
                  <div className={styles.paymentGrid}>
                    <StylizedQr accent="#1d4ed8" label={`VietQR · ${selectedBank}`} />
                    <div className={styles.paymentDetails}>
                      <div className={styles.inputGrid}>
                        <div className={styles.inputField}>
                          <label htmlFor="bank-select">Chọn ngân hàng thụ hưởng</label>
                          <select
                            id="bank-select"
                            value={selectedBank}
                            onChange={(e) => setSelectedBank(e.target.value)}
                          >
                            {Object.entries(BANK_ACCOUNTS).map(([code, bank]) => (
                              <option key={code} value={code}>
                                {bank.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className={styles.inputField}>
                          <label htmlFor="bank-ref">Mã tham chiếu / Bút toán (nếu có)</label>
                          <input
                            id="bank-ref"
                            type="text"
                            placeholder="Ví dụ: FT2634301928"
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className={styles.transferBox}>
                        <div className={styles.transferRow}>
                          <span>Ngân hàng</span>
                          <strong>{activeBank.name}</strong>
                        </div>
                        <div className={styles.transferRow}>
                          <span>Số tài khoản</span>
                          <span className={styles.transferValueWrap}>
                            <code>{activeBank.accountNo}</code>
                            <button
                              type="button"
                              className={styles.copyButton}
                              onClick={() =>
                                copyText(
                                  "bank-acc",
                                  activeBank.accountNo.replace(/\s+/g, ""),
                                )
                              }
                            >
                              {copiedField === "bank-acc"
                                ? "Đã chép"
                                : "Sao chép"}
                            </button>
                          </span>
                        </div>
                        <div className={styles.transferRow}>
                          <span>Chủ tài khoản</span>
                          <strong>CONG TY CO PHAN UDEMY VIETNAM</strong>
                        </div>
                        <div className={styles.transferRow}>
                          <span>Số tiền chuyển khoản</span>
                          <strong>{formatPrice(total)}</strong>
                        </div>
                        <div className={styles.transferRow}>
                          <span>Nội dung chuyển khoản</span>
                          <span className={styles.transferValueWrap}>
                            <code>{transferNote}</code>
                            <button
                              type="button"
                              className={styles.copyButton}
                              onClick={() => copyText("bank-note", transferNote)}
                            >
                              {copiedField === "bank-note"
                                ? "Đã chép"
                                : "Sao chép"}
                            </button>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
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
                    <strong>{course.customTitle ?? t(course.titleKey)}</strong>
                    <span>Giảng viên: {course.instructor}</span>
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
                placeholder="Nhập HOC10, UDEMY10, WELCOME50K"
                autoComplete="off"
              />
              <button type="button" onClick={applyCoupon}>
                Áp dụng
              </button>
            </div>
            {appliedCode && (
              <p className={styles.success} role="status">
                Đã áp dụng mã {appliedCode}: giảm {formatPrice(discount)}.
              </p>
            )}
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <p className={styles.legalNote}>
            Bằng việc hoàn tất giao dịch mua hàng, bạn đồng ý với{" "}
            <Link href="/courses">Điều khoản sử dụng này</Link>.
          </p>

          <button
            className={styles.primaryButton}
            type="button"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            onClick={confirmOrder}
          >
            <LockOutlinedIcon fontSize="small" />
            <span>
              {isSubmitting
                ? "Đang gửi đơn hàng..."
                : `Thanh toán ${formatPrice(total)}`}
            </span>
          </button>

          <div className={styles.approvalNote}>
            Phương thức đã chọn:{" "}
            <strong>
              {paymentMethod === "MOMO"
                ? "Ví MoMo"
                : paymentMethod === "ZALOPAY"
                  ? "Ví ZaloPay"
                  : `Ngân hàng ${activeBank.name}`}
            </strong>
            . Sau khi xác nhận thanh toán, đơn hàng sẽ gửi sang Admin duyệt và mở khóa học trong mục Khóa học của tôi.
          </div>

          <div className={styles.guaranteeBox}>
            <strong>Đảm bảo hoàn tiền trong 30 ngày</strong>
            Không hài lòng? Được hoàn tiền đầy đủ trong vòng 30 ngày. Đơn giản và dễ dàng!
          </div>
        </div>
      </aside>
    </div>
  );
}
