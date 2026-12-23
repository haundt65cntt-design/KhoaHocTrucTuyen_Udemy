"use client";

import React, { Suspense } from "react";
import { notFound, useParams } from "next/navigation";
import CourseDetail from "./course-detail";
import styles from "./course-detail.module.css";
import { useResolvedCourse } from "../../../lib/use-catalog-courses";

function CourseContentInner() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");
  const { course, details, resolvedMedia, ready } = useResolvedCourse(id);

  if (!id) {
    notFound();
  }

  if (!ready && (!course || !details)) {
    return (
      <main className={styles.main}>
        <p role="status">Đang tải thông tin khóa học...</p>
      </main>
    );
  }

  if (!course || !details) {
    notFound();
  }

  return (
    <CourseDetail
      course={course}
      details={details}
      resolvedMedia={resolvedMedia}
    />
  );
}

export default function CoursePage() {
  return (
    <Suspense
      fallback={
        <main className={styles.main}>
          <p role="status">Đang tải thông tin khóa học...</p>
        </main>
      }
    >
      <CourseContentInner />
    </Suspense>
  );
}
