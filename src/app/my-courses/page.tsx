import type { Metadata } from "next";
import { Suspense } from "react";
import StudentShell from "../../components/student-shell";
import MyCoursesContent from "./my-courses-content";

export const metadata: Metadata = {
  title: "Khóa học của tôi | Udemy",
  description: "Xem các khóa học đã mua và tiến độ học tập.",
};

export default function MyCoursesPage() {
  return (
    <StudentShell
      title="Khóa học của tôi"
      description="Tiếp tục học và theo dõi tiến độ của bạn trên thiết bị này."
    >
      <Suspense fallback={<p role="status">Đang tải khóa học...</p>}>
        <MyCoursesContent />
      </Suspense>
    </StudentShell>
  );
}
