import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import StudentShell from "../../../components/student-shell";
import { courses } from "../../../lib/course-catalog";
import CertificateDetail from "./certificate-detail";

export const metadata: Metadata = {
  title: "Chứng chỉ hoàn thành | Udemy",
  description: "Xem và lưu chứng chỉ hoàn thành khóa học demo.",
};

type CertificatePageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return courses.map((course) => ({ id: String(course.id) }));
}

export default function CertificatePage({ params }: CertificatePageProps) {
  return (
    <StudentShell title="Chứng chỉ" printable>
      <Suspense fallback={<p role="status">Đang tải chứng chỉ...</p>}>
        <CertificateContent params={params} />
      </Suspense>
    </StudentShell>
  );
}

async function CertificateContent({ params }: CertificatePageProps) {
  const { id } = await params;
  const courseId = Number(id);
  const course = courses.find((item) => item.id === courseId);

  if (!Number.isSafeInteger(courseId) || !course) {
    notFound();
  }

  return <CertificateDetail course={course} />;
}
