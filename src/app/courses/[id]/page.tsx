"use client";

import React, { Suspense } from "react";
import { notFound, useParams } from "next/navigation";
import CourseDetail from "./course-detail";
import styles from "./course-detail.module.css";
import { courseDetails, courses } from "../../../lib/course-catalog";
import { useLocalCatalogCourse } from "../../../lib/use-catalog-courses";

function LocalCourseDetail({ courseId }: { courseId: string }) {
  const { course, details, resolvedMedia, ready } =
    useLocalCatalogCourse(courseId);

  if (!ready) {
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

function CourseContentInner() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");
  const numericId = Number(id);

  if (Number.isSafeInteger(numericId)) {
    const course = courses.find((item) => item.id === numericId);
    const details = course ? courseDetails[course.id] : undefined;

    if (course && details) {
      return <CourseDetail course={course} details={details} />;
    }
  }

  if (!id) {
    notFound();
  }

  return <LocalCourseDetail courseId={id} />;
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
