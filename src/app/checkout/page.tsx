import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import SiteFooter from "../../components/site-footer";
import CheckoutContent from "./checkout-content";
import styles from "./checkout.module.css";

export const metadata: Metadata = {
  title: "Thanh toán | Udemy",
  description: "Thanh toán khóa học an toàn bằng thẻ qua cổng Stripe.",
};

export default function CheckoutPage() {
  return (
    <div className={styles.pageShell}>
      <header className={styles.checkoutHeader}>
        <div className={styles.checkoutHeaderInner}>
          <Link className={styles.brand} href="/" aria-label="Udemy trang chủ">
            udemy<span>.</span>
          </Link>
          <Link className={styles.cancelLink} href="/cart">
            Hủy
          </Link>
        </div>
      </header>

      <main className={styles.checkoutMain}>
        <Suspense
          fallback={
            <p className={styles.status} role="status">
              Đang tải đơn hàng...
            </p>
          }
        >
          <CheckoutContent />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
