import type { Metadata } from "next";
import { Suspense } from "react";
import StudentShell from "../../../components/student-shell";
import VnpayReturnContent from "./return-content";

export const metadata: Metadata = {
  title: "Kết quả thanh toán VNPAY | Udemy",
  description: "Xác thực kết quả giao dịch thanh toán qua VNPAY.",
};

export default function VnpayReturnPage() {
  return (
    <StudentShell title="Xác thực thanh toán VNPAY">
      <Suspense fallback={<p role="status">Đang kiểm tra kết quả VNPAY...</p>}>
        <VnpayReturnContent />
      </Suspense>
    </StudentShell>
  );
}
