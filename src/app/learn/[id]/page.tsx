"use client";

import React, { Suspense } from "react";
import { notFound, useParams } from "next/navigation";
import StudentShell from "../../../components/student-shell";
import { useResolvedCourse } from "../../../lib/use-catalog-courses";
import CourseLearning from "./course-learning";

function LearningContentInner() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");
  const { course, details, resolvedMedia, ready } = useResolvedCourse(id);

  if (!id) {
    notFound();
  }

  if (!ready && (!course || !details)) {
    return <p role="status">Đang tải bài học...</p>;
  }

  if (!course || !details) {
    notFound();
  }

  return (
    <CourseLearning
      course={course}
      details={details}
      resolvedMedia={resolvedMedia}
    />
  );
}

export default function LearningPage() {
  return (
    <StudentShell title="Học trực tuyến">
      <Suspense fallback={<p role="status">Đang tải bài học...</p>}>
        <LearningContentInner />
      </Suspense>
    </StudentShell>
  );
}
