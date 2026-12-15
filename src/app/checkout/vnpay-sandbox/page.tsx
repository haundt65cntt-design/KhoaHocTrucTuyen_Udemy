import type { Metadata } from "next";
import { Suspense } from "react";
import VnpaySandboxContent from "./sandbox-content";

export const metadata: Metadata = {
  title: "Cổng thanh toán VNPAY | Udemy",
  description: "Xác thực và thanh toán đơn hàng qua VNPAY Sandbox.",
};

export default function VnpaySandboxPage() {
  return (
    <Suspense
      fallback={
        <p style={{ padding: 32, textAlign: "center" }} role="status">
          Đang chuyển tới cổng thanh toán VNPAY...
        </p>
      }
    >
      <VnpaySandboxContent />
    </Suspense>
  );
}
