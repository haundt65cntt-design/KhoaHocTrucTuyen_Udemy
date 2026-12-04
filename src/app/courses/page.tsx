import type { Metadata } from "next";
import { Suspense } from "react";
import CourseListing from "./course-listing";
import styles from "./courses.module.css";

export const metadata: Metadata = {
  title: "Khóa học | Udemy",
  description: "Tìm, lọc và sắp xếp các khóa học trực tuyến.",
};

type CoursesPageProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};

export default function CoursesPage({
  searchParams,
}: CoursesPageProps) {
  return (
    <Suspense
      fallback={
        <main className={styles.main}>
          <p role="status">Đang tải danh sách khóa học...</p>
        </main>
      }
    >
      <CourseListingFromSearchParams searchParams={searchParams} />
    </Suspense>
  );
}

async function CourseListingFromSearchParams({
  searchParams,
}: CoursesPageProps) {
  const { q } = await searchParams;
  const initialQuery = Array.isArray(q) ? (q[0] ?? "") : (q ?? "");

  return <CourseListing key={initialQuery} initialQuery={initialQuery} />;
}
