import type { Metadata } from "next";
import StudentShell from "../../components/student-shell";
import CertificatesContent from "./certificates-content";

export const metadata: Metadata = {
  title: "Chứng chỉ của tôi | Udemy",
  description: "Xem chứng chỉ hoàn thành khóa học demo.",
};

export default function CertificatesPage() {
  return (
    <StudentShell
      title="Chứng chỉ của tôi"
      description="Chứng chỉ sẽ xuất hiện khi bạn hoàn thành tất cả bài học của khóa học."
    >
      <CertificatesContent />
    </StudentShell>
  );
}
