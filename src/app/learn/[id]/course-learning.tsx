"use client";

import { type FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import { useLanguage } from "../../../i18n/language-provider";
import { getCourseLessons } from "../../../lib/course-lessons";
import {
  getCoursePurchaseStatus,
  saveCourseProgress,
  type CourseProgress,
} from "../../../lib/student-store";
import { useStudentStore } from "../../../lib/use-student-store";
import type { Course, CourseDetails } from "../../../lib/course-catalog";
import styles from "./learning.module.css";

type VideoSource =
  | { type: "file"; src: string }
  | { type: "embed"; src: string };

function getVideoSource(value: string): VideoSource {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Vui lòng nhập một URL video hợp lệ.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("URL video phải bắt đầu bằng http:// hoặc https://.");
  }
  if (url.username || url.password) {
    throw new Error("URL video không được chứa thông tin đăng nhập.");
  }

  const hostname = url.hostname.toLowerCase();
  if (
    hostname === "youtu.be" ||
    hostname === "youtube.com" ||
    hostname.endsWith(".youtube.com") ||
    hostname === "youtube-nocookie.com" ||
    hostname.endsWith(".youtube-nocookie.com")
  ) {
    const videoId =
      hostname === "youtu.be"
        ? url.pathname.split("/").filter(Boolean)[0]
        : url.searchParams.get("v") ??
          url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
    if (!videoId || !/^[\w-]{11}$/.test(videoId)) {
      throw new Error("Không tìm thấy mã video hợp lệ trong link YouTube.");
    }

    return {
      type: "embed",
      src: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
    };
  }

  if (hostname === "vimeo.com" || hostname.endsWith(".vimeo.com")) {
    const videoId = url.pathname.match(/(?:^|\/)(\d+)(?:\/|$)/)?.[1];
    if (!videoId) {
      throw new Error("Không tìm thấy mã video hợp lệ trong link Vimeo.");
    }

    const embedUrl = new URL(`https://player.vimeo.com/video/${videoId}`);
    const privateHash = url.searchParams.get("h");
    if (privateHash && /^[\w-]+$/.test(privateHash)) {
      embedUrl.searchParams.set("h", privateHash);
    }
    return { type: "embed", src: embedUrl.toString() };
  }

  return { type: "file", src: url.toString() };
}

export default function CourseLearning({
  course,
  details,
  resolvedMedia = {},
}: {
  course: Course;
  details: CourseDetails;
  resolvedMedia?: Record<string, string>;
}) {
  const { t } = useLanguage();
  const courseTitle = course.customTitle ?? t(course.titleKey);
  const lessons = useMemo(
    () => getCourseLessons(course.id, details),
    [course.id, details],
  );
  const { store, error: loadError } = useStudentStore();
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [activeVideoSources, setActiveVideoSources] = useState<
    Record<string, VideoSource>
  >({});
  const [videoError, setVideoError] = useState("");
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
  const lessonVideoUrl = activeLesson?.videoUrl;
  const savedVideoUrl = lessonVideoUrl?.startsWith("media:")
    ? resolvedMedia[lessonVideoUrl]
    : lessonVideoUrl?.startsWith("http://") ||
        lessonVideoUrl?.startsWith("https://")
      ? lessonVideoUrl
      : undefined;
  const activeVideoSource = activeLesson
    ? activeVideoSources[activeLesson.id] ??
      (savedVideoUrl ? { type: "file" as const, src: savedVideoUrl } : undefined)
    : undefined;
  const completedCount = lessons.filter((lesson) =>
    completedLessonIds.includes(lesson.id),
  ).length;
  const percent =
    lessons.length === 0 ? 0 : Math.round((completedCount / lessons.length) * 100);
  const purchaseStatus = getCoursePurchaseStatus(store, course.id);
  const isEnrolled = purchaseStatus === "approved";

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
    setVideoError("");
    updateProgress({
      courseId: course.id,
      completedLessonIds,
      activeLessonId: lessonId,
    });
  };

  const playVideo = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeLesson) {
      return;
    }

    const videoUrl = videoUrls[activeLesson.id]?.trim() ?? "";
    try {
      const source = getVideoSource(videoUrl);
      setActiveVideoSources((current) => ({
        ...current,
        [activeLesson.id]: source,
      }));
      setVideoError("");
    } catch (error) {
      setVideoError(
        error instanceof Error ? error.message : "URL video không hợp lệ.",
      );
    }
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
        <h2>
          {purchaseStatus === "pending"
            ? "Đơn hàng của bạn đang chờ Admin duyệt"
            : "Khóa học này chưa có trong tài khoản demo của bạn"}
        </h2>
        <p>
          {purchaseStatus === "pending"
            ? "Vui lòng đợi Quản trị viên xác nhận đơn hàng tại Quản lý đơn hàng để mở khóa nội dung học."
            : "Thêm khóa học vào giỏ hàng và hoàn tất thanh toán để bắt đầu học."}
        </p>
        <Link
          className={styles.primaryLink}
          href={
            purchaseStatus === "pending"
              ? "/my-courses"
              : `/courses/${course.id}`
          }
        >
          {purchaseStatus === "pending" ? "Xem Khóa học của tôi" : "Xem khóa học"}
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
        <p className={styles.courseTitle}>{courseTitle}</p>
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
            <div className={styles.player}>
              {activeVideoSource?.type === "file" ? (
                <video
                  key={activeVideoSource.src}
                  className={styles.video}
                  src={activeVideoSource.src}
                  poster={
                    course.image.startsWith("media:")
                      ? resolvedMedia[course.image] ?? undefined
                      : course.image
                  }
                  controls
                  playsInline
                  preload="metadata"
                  crossOrigin="use-credentials"
                  aria-label={`Video bài học: ${activeLesson.title}`}
                  onError={() =>
                    setVideoError(
                      "Không thể tải video. Kiểm tra URL, định dạng và quyền truy cập của nguồn.",
                    )
                  }
                >
                  Trình duyệt của bạn không hỗ trợ phát video.
                </video>
              ) : activeVideoSource?.type === "embed" ? (
                <iframe
                  key={activeVideoSource.src}
                  className={styles.video}
                  src={activeVideoSource.src}
                  title={`Video bài học: ${activeLesson.title}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                />
              ) : (
                <div className={styles.playerPlaceholder}>
                  <p>Chưa có video cho bài học này</p>
                  <span>Dán URL MP4, YouTube hoặc Vimeo để bắt đầu xem.</span>
                </div>
              )}
            </div>

            <form className={styles.videoForm} onSubmit={playVideo}>
              <label htmlFor="lesson-video-url">URL video bài học</label>
              <div className={styles.videoFormRow}>
                <input
                  id="lesson-video-url"
                  type="url"
                  value={videoUrls[activeLesson.id] ?? ""}
                  onChange={(event) => {
                    setVideoUrls((current) => ({
                      ...current,
                      [activeLesson.id]: event.target.value,
                    }));
                    setVideoError("");
                  }}
                  placeholder="https://... (MP4, YouTube hoặc Vimeo)"
                  required
                />
                <button type="submit">Phát video</button>
              </div>
              {videoError && <p className={styles.videoError} role="alert">{videoError}</p>}
            </form>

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
                “{activeLesson.title}”. Video bài học có thể phát từ URL MP4, YouTube
                hoặc Vimeo.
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
