import type { Metadata } from "next";
import { Suspense } from "react";
import CourseListing from "./course-listing";
import styles from "./courses.module.css";

export const metadata: Metadata = {
  title: "Khóa học | Udemy",
  description: "Tìm, lọc và sắp xếp các khóa học trực tuyến.",
};

export default function CoursesPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.main}>
          <p role="status">Đang tải danh sách khóa học...</p>
        </main>
      }
    >
      <CourseListing />
    </Suspense>
  );
}
