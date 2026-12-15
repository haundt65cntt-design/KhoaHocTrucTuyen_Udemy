import type { Metadata } from "next";
import { Suspense } from "react";
import StudentShell from "../../../components/student-shell";
import CheckoutSuccessContent from "./success-content";

export const metadata: Metadata = {
  title: "Thanh toán thành công | Udemy",
  description: "Đơn hàng đã thanh toán thành công và mở khóa học.",
};

export default function CheckoutSuccessPage() {
  return (
    <StudentShell title="Thanh toán thành công">
      <Suspense fallback={<p role="status">Đang tải thông tin đơn hàng...</p>}>
        <CheckoutSuccessContent />
      </Suspense>
    </StudentShell>
  );
}
