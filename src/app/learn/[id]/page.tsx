"use client";

import React, { Suspense } from "react";
import { notFound, useParams } from "next/navigation";
import StudentShell from "../../../components/student-shell";
import { courseDetails, courses } from "../../../lib/course-catalog";
import { useLocalCatalogCourse } from "../../../lib/use-catalog-courses";
import CourseLearning from "./course-learning";

function LocalCourseLearning({ courseId }: { courseId: string }) {
  const { course, details, resolvedMedia, ready } =
    useLocalCatalogCourse(courseId);

  if (!ready) {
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

function LearningContentInner() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");
  const courseId = Number(id);

  if (Number.isSafeInteger(courseId)) {
    const course = courses.find((item) => item.id === courseId);
    const details = course ? courseDetails[course.id] : undefined;

    if (course && details) {
      return <CourseLearning course={course} details={details} />;
    }
  }

  if (!id) {
    notFound();
  }

  return <LocalCourseLearning courseId={id} />;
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
