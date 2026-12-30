"use client";

import { Suspense } from "react";
import { notFound, useParams } from "next/navigation";
import StudentShell from "../../../components/student-shell";
import { useResolvedCourse } from "../../../lib/use-catalog-courses";
import CertificateDetail from "./certificate-detail";

function CertificateContentInner() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");
  const { course, details, ready } = useResolvedCourse(id);

  if (!id) {
    notFound();
  }

  if (!ready && (!course || !details)) {
    return <p role="status">Đang tải chứng chỉ...</p>;
  }

  if (!course || !details) {
    notFound();
  }

  return <CertificateDetail course={course} details={details} />;
}

export default function CertificatePage() {
  return (
    <StudentShell title="Chứng chỉ" printable>
      <Suspense fallback={<p role="status">Đang tải chứng chỉ...</p>}>
        <CertificateContentInner />
      </Suspense>
    </StudentShell>
  );
}
