import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CourseDetail from "./course-detail";
import styles from "./course-detail.module.css";
import { courseDetails, courses } from "../../../lib/course-catalog";

export const metadata: Metadata = {
  title: "Chi tiết khóa học | Udemy",
  description: "Xem nội dung, giảng viên và thông tin khóa học.",
};

type CoursePageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return courses.map((course) => ({ id: String(course.id) }));
}

export default function CoursePage({ params }: CoursePageProps) {
  return (
    <Suspense
      fallback={
        <main className={styles.main}>
          <p role="status">Đang tải thông tin khóa học...</p>
        </main>
      }
    >
      <CourseContent params={params} />
    </Suspense>
  );
}

async function CourseContent({ params }: CoursePageProps) {
  const { id } = await params;
  const courseId = Number(id);
  const course = courses.find((item) => item.id === courseId);
  const details = course ? courseDetails[course.id] : undefined;

  if (!Number.isSafeInteger(courseId) || !course || !details) {
    notFound();
  }

  return <CourseDetail course={course} details={details} />;
}
