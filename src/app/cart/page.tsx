import type { Metadata } from "next";
import StudentShell from "../../components/student-shell";
import CartContent from "./cart-content";

export const metadata: Metadata = {
  title: "Giỏ hàng | Udemy",
  description: "Xem và quản lý các khóa học trong giỏ hàng.",
};

export default function CartPage() {
  return (
    <StudentShell
      title="Giỏ hàng"
      description="Các khóa học bạn muốn học được lưu tại đây trên thiết bị này."
    >
      <CartContent />
    </StudentShell>
  );
}
