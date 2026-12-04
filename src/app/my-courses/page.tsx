import type { Metadata } from "next";
import { Suspense } from "react";
import StudentShell from "../../components/student-shell";
import MyCoursesContent from "./my-courses-content";

export const metadata: Metadata = {
  title: "Khóa học của tôi | Udemy",
  description: "Xem các khóa học đã mua và tiến độ học tập.",
};

type MyCoursesPageProps = {
  searchParams: Promise<{ checkout?: string }>;
};

export default function MyCoursesPage({ searchParams }: MyCoursesPageProps) {
  return (
    <StudentShell
      title="Khóa học của tôi"
      description="Tiếp tục học và theo dõi tiến độ của bạn trên thiết bị này."
    >
      <Suspense fallback={<p role="status">Đang tải khóa học...</p>}>
        <MyCoursesPageContent searchParams={searchParams} />
      </Suspense>
    </StudentShell>
  );
}

async function MyCoursesPageContent({ searchParams }: MyCoursesPageProps) {
  const { checkout } = await searchParams;
  return <MyCoursesContent checkoutComplete={checkout === "success"} />;
}
