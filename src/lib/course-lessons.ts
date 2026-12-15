import { courseDetails, type CourseDetails } from "./course-catalog";

export type CourseLesson = {
  id: string;
  vodLessonId?: string | number;
  videoStatus?: "UPLOADING" | "PROCESSING" | "READY" | "FAILED";
  isPreview?: boolean;
  sectionTitle: string;
  title: string;
  duration?: string;
  videoUrl?: string;
};

export function getCourseLessons(
  courseId: number,
  detailsOverride?: CourseDetails,
): CourseLesson[] {
  const details = detailsOverride ?? courseDetails[courseId];
  if (!details) {
    return [];
  }

  return details.curriculum.flatMap((section, sectionIndex) => {
    if (section.lessonItems && section.lessonItems.length > 0) {
      return section.lessonItems.map((lesson, lessonIndex) => ({
        id: `${sectionIndex}-${lessonIndex}`,
        vodLessonId: lesson.vodLessonId,
        videoStatus: lesson.videoStatus,
        isPreview: lesson.isPreview,
        sectionTitle: section.title,
        title: lesson.title,
        duration: lesson.duration,
        videoUrl: lesson.videoUrl,
      }));
    }

    return section.lessons.map((title, lessonIndex) => ({
      id: `${sectionIndex}-${lessonIndex}`,
      sectionTitle: section.title,
      title,
    }));
  });
}
