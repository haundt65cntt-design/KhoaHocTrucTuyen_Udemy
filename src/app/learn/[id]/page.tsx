import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import StudentShell from "../../../components/student-shell";
import { courseDetails, courses } from "../../../lib/course-catalog";
import CourseLearning from "./course-learning";

export const metadata: Metadata = {
  title: "Học trực tuyến | Udemy",
  description: "Học bài và theo dõi tiến độ khóa học.",
};

type LearningPageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return courses.map((course) => ({ id: String(course.id) }));
}

export default function LearningPage({ params }: LearningPageProps) {
  return (
    <StudentShell title="Học trực tuyến">
      <Suspense fallback={<p role="status">Đang tải bài học...</p>}>
        <LearningContent params={params} />
      </Suspense>
    </StudentShell>
  );
}

async function LearningContent({ params }: LearningPageProps) {
  const { id } = await params;
  const courseId = Number(id);
  const course = courses.find((item) => item.id === courseId);
  const details = course ? courseDetails[course.id] : undefined;

  if (!Number.isSafeInteger(courseId) || !course || !details) {
    notFound();
  }

  return <CourseLearning course={course} details={details} />;
}
