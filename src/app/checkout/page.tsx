import type { Metadata } from "next";
import StudentShell from "../../components/student-shell";
import CheckoutContent from "./checkout-content";

export const metadata: Metadata = {
  title: "Thanh toán | Udemy",
  description: "Xem lại đơn hàng demo và hoàn tất đăng ký khóa học.",
};

export default function CheckoutPage() {
  return (
    <StudentShell
      title="Thanh toán"
      description="Kiểm tra đơn hàng trước khi xác nhận."
    >
      <CheckoutContent />
    </StudentShell>
  );
}
