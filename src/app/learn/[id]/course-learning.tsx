"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import { useLanguage } from "../../../i18n/language-provider";
import { getCourseLessons } from "../../../lib/course-lessons";
import {
  saveCourseProgress,
  type CourseProgress,
} from "../../../lib/student-store";
import { useStudentStore } from "../../../lib/use-student-store";
import type { Course, CourseDetails } from "../../../lib/course-catalog";
import styles from "./learning.module.css";

export default function CourseLearning({
  course,
  details,
}: {
  course: Course;
  details: CourseDetails;
}) {
  const { t } = useLanguage();
  const lessons = useMemo(() => getCourseLessons(course.id), [course.id]);
  const { store, error: loadError } = useStudentStore();
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [actionError, setActionError] = useState("");

  const progress = store?.progress.find((item) => item.courseId === course.id);
  const completedLessonIds = progress?.completedLessonIds ?? [];
  const activeLessonId =
    selectedLessonId ??
    (progress?.activeLessonId &&
    lessons.some((lesson) => lesson.id === progress.activeLessonId)
      ? progress.activeLessonId
      : lessons[0]?.id ?? "");
  const activeLesson =
    lessons.find((lesson) => lesson.id === activeLessonId) ?? lessons[0];
  const completedCount = lessons.filter((lesson) =>
    completedLessonIds.includes(lesson.id),
  ).length;
  const percent =
    lessons.length === 0 ? 0 : Math.round((completedCount / lessons.length) * 100);
  const isEnrolled = store?.purchases.some(
    (purchase) => purchase.courseId === course.id,
  );

  const updateProgress = (nextProgress: CourseProgress) => {
    try {
      saveCourseProgress(nextProgress);
      setActionError("");
    } catch (saveError) {
      setActionError(
        saveError instanceof Error
          ? saveError.message
          : "Không thể lưu tiến độ. Vui lòng thử lại.",
      );
    }
  };

  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setIsPlaying(false);
    updateProgress({
      courseId: course.id,
      completedLessonIds,
      activeLessonId: lessonId,
    });
  };

  const markComplete = () => {
    if (!activeLesson || completedLessonIds.includes(activeLesson.id)) {
      return;
    }
    const nextCompletedLessonIds = [...completedLessonIds, activeLesson.id];
    const isCourseComplete =
      lessons.length > 0 &&
      lessons.every((lesson) => nextCompletedLessonIds.includes(lesson.id));
    updateProgress({
      courseId: course.id,
      completedLessonIds: nextCompletedLessonIds,
      activeLessonId: activeLesson.id,
      ...(isCourseComplete
        ? { completedAt: progress?.completedAt ?? new Date().toISOString() }
        : {}),
    });
  };

  if (!store && !loadError) {
    return <p className={styles.status} role="status">Đang tải bài học...</p>;
  }

  if (loadError && !store) {
    return <p className={styles.error} role="alert">{loadError}</p>;
  }

  if (!isEnrolled) {
    return (
      <section className={styles.locked}>
        <h2>Khóa học này chưa có trong tài khoản demo của bạn</h2>
        <p>Thêm khóa học vào giỏ hàng và hoàn tất thanh toán mô phỏng để bắt đầu học.</p>
        <Link className={styles.primaryLink} href={`/courses/${course.id}`}>
          Xem khóa học
        </Link>
      </section>
    );
  }

  return (
    <div className={styles.layout}>
      <section className={styles.lessonPanel}>
        <Link className={styles.backLink} href="/my-courses">
          ← Khóa học của tôi
        </Link>
        <p className={styles.courseTitle}>{t(course.titleKey)}</p>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label="Tiến độ hoàn thành khóa học"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className={styles.progressText}>
          Đã hoàn thành {completedCount} / {lessons.length} bài · {percent}%
        </p>

        {activeLesson ? (
          <>
            <div className={styles.player} style={{ backgroundImage: `url("${course.image}")` }}>
              <div className={styles.playerOverlay} />
              <button
                type="button"
                className={styles.playButton}
                aria-label={isPlaying ? "Tạm dừng video demo" : "Phát video demo"}
                onClick={() => setIsPlaying((playing) => !playing)}
              >
                {isPlaying ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
              </button>
              <p>{isPlaying ? "Đang phát (mô phỏng)" : "Video bài học demo"}</p>
              <span>Nội dung video thật chưa được cung cấp</span>
            </div>

            <div className={styles.lessonHeading}>
              <div>
                <p>{activeLesson.sectionTitle}</p>
                <h2>{activeLesson.title}</h2>
              </div>
              <button
                type="button"
                className={styles.completeButton}
                disabled={completedLessonIds.includes(activeLesson.id)}
                onClick={markComplete}
              >
                <CheckCircleRoundedIcon aria-hidden="true" />
                {completedLessonIds.includes(activeLesson.id)
                  ? "Đã hoàn thành"
                  : "Đánh dấu hoàn thành"}
              </button>
            </div>

            <section className={styles.lessonNotes}>
              <h2>Nội dung bài học</h2>
              <p>
                Đây là nội dung minh họa cho giao diện học tập. Bài học đang chọn là
                “{activeLesson.title}”. Video và tài liệu thực tế có thể được tích hợp
                khi có nguồn nội dung.
              </p>
              <h3>Mục tiêu khóa học</h3>
              <ul>
                {details.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}
              </ul>
            </section>
          </>
        ) : (
          <p>Khóa học này chưa có bài học.</p>
        )}
        {(loadError || actionError) && (
          <p className={styles.error} role="alert">{actionError || loadError}</p>
        )}
      </section>

      <aside className={styles.curriculum}>
        <h2>Nội dung khóa học</h2>
        {details.curriculum.map((section, sectionIndex) => (
          <section className={styles.section} key={section.title}>
            <h3>{section.title}</h3>
            {section.lessons.map((title, lessonIndex) => {
              const lessonId = `${sectionIndex}-${lessonIndex}`;
              const isActive = activeLesson?.id === lessonId;
              const isComplete = completedLessonIds.includes(lessonId);

              return (
                <button
                  type="button"
                  className={`${styles.lessonButton}${isActive ? ` ${styles.activeLesson}` : ""}`}
                  key={lessonId}
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => selectLesson(lessonId)}
                >
                  <span className={styles.lessonStatus}>
                    {isComplete ? <CheckCircleRoundedIcon /> : `${lessonIndex + 1}`}
                  </span>
                  <span>{title}</span>
                </button>
              );
            })}
          </section>
        ))}
      </aside>
    </div>
  );
}
