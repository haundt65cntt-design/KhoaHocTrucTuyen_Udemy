import { courses, type Course } from "./course-catalog";
import {
  getCourseLessons,
  type CourseLesson,
} from "./course-lessons";
import type {
  CourseProgress,
  PurchasedCourse,
  StudentStore,
} from "./student-store";

export type CertificateEligibility = {
  course: Course | undefined;
  purchase: PurchasedCourse | undefined;
  progress: CourseProgress | undefined;
  lessons: CourseLesson[];
  completedCount: number;
  eligible: boolean;
};

export function getCertificateEligibility(
  store: StudentStore,
  courseId: number,
): CertificateEligibility {
  const course = courses.find((item) => item.id === courseId);
  const purchase = store.purchases.find((item) => item.courseId === courseId);
  const progress = store.progress.find((item) => item.courseId === courseId);
  const lessons = getCourseLessons(courseId);
  const completedLessonIds = progress?.completedLessonIds ?? [];
  const completedCount = lessons.filter((lesson) =>
    completedLessonIds.includes(lesson.id),
  ).length;

  return {
    course,
    purchase,
    progress,
    lessons,
    completedCount,
    eligible:
      Boolean(course && purchase) &&
      lessons.length > 0 &&
      completedCount === lessons.length,
  };
}

export function getEarnedCertificates(store: StudentStore) {
  return store.purchases
    .map((purchase) => getCertificateEligibility(store, purchase.courseId))
    .filter(
      (
        certificate,
      ): certificate is CertificateEligibility & {
        course: Course;
        purchase: PurchasedCourse;
        progress: CourseProgress;
      } =>
        certificate.eligible &&
        certificate.course !== undefined &&
        certificate.purchase !== undefined &&
        certificate.progress !== undefined,
    )
    .reverse();
}
