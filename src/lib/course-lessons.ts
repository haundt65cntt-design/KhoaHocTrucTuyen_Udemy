import { courseDetails } from "./course-catalog";

export type CourseLesson = {
  id: string;
  sectionTitle: string;
  title: string;
};

export function getCourseLessons(courseId: number): CourseLesson[] {
  const details = courseDetails[courseId];
  if (!details) {
    return [];
  }

  return details.curriculum.flatMap((section, sectionIndex) =>
    section.lessons.map((title, lessonIndex) => ({
      id: `${sectionIndex}-${lessonIndex}`,
      sectionTitle: section.title,
      title,
    })),
  );
}
