import type { Metadata } from "next";
import { Suspense } from "react";
import StudentShell from "../../../components/student-shell";
import PaymentResultContent from "./result-content";

export const metadata: Metadata = {
  title: "Kết quả thanh toán VNPay | Udemy",
  description: "Xác nhận trạng thái đơn hàng sau khi thanh toán qua cổng VNPay.",
};

export default function PaymentResultPage() {
  return (
    <StudentShell
      title="Kết quả thanh toán VNPay"
      description="Kiểm tra và xác nhận trạng thái đơn hàng của bạn."
    >
      <Suspense fallback={<p role="status">Đang kiểm tra kết quả thanh toán...</p>}>
        <PaymentResultContent />
      </Suspense>
    </StudentShell>
  );
}
