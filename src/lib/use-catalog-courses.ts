"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  courses,
  type Course,
  type CourseDetails,
  type CurriculumLesson,
} from "./course-catalog";
import { getMediaBlob } from "./media-store";

export const INSTRUCTOR_COURSES_KEY = "instructor_created_courses";
export const INSTRUCTOR_COURSES_EVENT = "instructor-courses-change";

export interface StoredLectureItem {
  id?: string;
  vodLessonId?: string | number;
  videoStatus?: "UPLOADING" | "PROCESSING" | "READY" | "FAILED";
  title?: string;
  duration?: string;
  type?: "video" | "article";
  isPreview?: boolean;
  videoUrl?: string;
  videoPreviewUrl?: string;
}

export interface StoredSectionItem {
  id?: string;
  title?: string;
  lectures?: StoredLectureItem[];
}

export interface StoredInstructorCourse {
  id: string | number;
  ownerId?: number;
  title?: string;
  subtitle?: string;
  category?: string;
  language?: string;
  level?: string;
  instructor?: string;
  ownerEmail?: string;
  price?: number;
  originalPrice?: number;
  thumbnailUrl?: string;
  description?: string;
  hasCertificate?: boolean;
  downloadableResources?: number;
  practiceTests?: number;
  learningOutcomes?: string[];
  requirements?: string[];
  sections?: StoredSectionItem[];
  status?: string;
  studentsCount?: number;
}

const CATEGORY_MAP: Record<string, string> = {
  "Lập trình": "Lập trình",
  "Phát triển/Lập trình": "Lập trình",
  "CNTT & Phần mềm": "Lập trình",
  "Thiết kế": "Thiết kế",
  "Nhiếp ảnh & Video": "Thiết kế",
  "Kinh doanh": "Kinh doanh",
  "Tài chính & Kế toán": "Kinh doanh",
  "Năng suất văn phòng": "Kinh doanh",
  Marketing: "Marketing",
  "Phát triển bản thân": "Phát triển bản thân",
  "Phát triển cá nhân": "Phát triển bản thân",
  "Phong cách sống": "Phát triển bản thân",
  "Sức khỏe & Thể dục": "Phát triển bản thân",
  "Âm nhạc": "Phát triển bản thân",
  "Giảng dạy & Học thuật": "Phát triển bản thân",
};

const CATEGORY_COVER: Record<
  string,
  { theme: string; image: string; mark: string }
> = {
  "Lập trình": {
    theme: "cover-purple",
    image:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=720&q=85",
    mark: "</>",
  },
  "Thiết kế": {
    theme: "cover-orange",
    image:
      "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=720&q=85",
    mark: "✳",
  },
  "Kinh doanh": {
    theme: "cover-pink",
    image:
      "https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?auto=format&fit=crop&w=720&q=85",
    mark: "₫",
  },
  Marketing: {
    theme: "cover-blue",
    image:
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=720&q=85",
    mark: "↗",
  },
  "Phát triển bản thân": {
    theme: "cover-yellow",
    image:
      "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=720&q=85",
    mark: "✦",
  },
};

function subscribeToCourses(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === INSTRUCTOR_COURSES_KEY) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(INSTRUCTOR_COURSES_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(INSTRUCTOR_COURSES_EVENT, onStoreChange);
  };
}

function getCoursesRawSnapshot() {
  if (typeof window === "undefined") {
    return "";
  }
  return localStorage.getItem(INSTRUCTOR_COURSES_KEY) ?? "";
}

function toNumericId(rawId: string | number, fallbackIndex: number): number {
  const parsed = Number(rawId);
  if (Number.isSafeInteger(parsed) && parsed > 0) {
    return parsed;
  }
  return 100000 + fallbackIndex;
}

export function toCatalogCourse(
  item: StoredInstructorCourse,
  index: number,
  resolvedMedia: Record<string, string> = {}
): Course | null {
  const title = typeof item.title === "string" ? item.title.trim() : "";
  if (!title) {
    return null;
  }
  if (item.status && item.status !== "published") {
    return null;
  }

  const rawCategory =
    typeof item.category === "string" && item.category.trim()
      ? item.category.trim()
      : "Lập trình";
  const mappedCategory = CATEGORY_MAP[rawCategory] ?? "Lập trình";
  const cover = CATEGORY_COVER[mappedCategory] ?? CATEGORY_COVER["Lập trình"];

  const priceAmount = Number(item.price) || 0;
  const originalPriceAmount = Number(item.originalPrice) || 0;
  const studentCount = Number(item.studentsCount) || 0;

  const rawThumb =
    typeof item.thumbnailUrl === "string" ? item.thumbnailUrl.trim() : "";
  const resolvedThumb = rawThumb.startsWith("media:")
    ? resolvedMedia[rawThumb] || ""
    : rawThumb.startsWith("blob:")
      ? ""
      : rawThumb;

  return {
    id: toNumericId(item.id, index),
    ownerId: item.ownerId,
    titleKey: "courseWeb",
    customTitle: title,
    customCategory: rawCategory,
    hasCustomThumbnail: Boolean(resolvedThumb),
    instructor:
      (typeof item.instructor === "string" && item.instructor.trim()) ||
      "Giảng viên Udemy",
    category: mappedCategory,
    rating: "5.0",
    reviews: "0",
    students: studentCount.toLocaleString("vi-VN"),
    studentCount,
    price:
      priceAmount <= 0
        ? "Miễn phí"
        : `${priceAmount.toLocaleString("vi-VN")}đ`,
    priceAmount,
    oldPrice:
      originalPriceAmount > priceAmount
        ? `${originalPriceAmount.toLocaleString("vi-VN")}đ`
        : "",
    badge: "Mới",
    theme: cover.theme,
    image: resolvedThumb || cover.image,
    mark: cover.mark,
  };
}

export function toCatalogCourseDetails(
  item: StoredInstructorCourse
): CourseDetails {
  const sections = Array.isArray(item.sections) ? item.sections : [];
  const curriculum = sections.map((section, sectionIndex) => {
    const lectures = Array.isArray(section.lectures) ? section.lectures : [];
    const lessonItems: CurriculumLesson[] = lectures.map((lec, lecIndex) => ({
      id: lec.id || `${sectionIndex}-${lecIndex}`,
      vodLessonId: lec.vodLessonId,
      videoStatus: lec.videoStatus,
      title: (lec.title || "").trim() || `Bài giảng ${lecIndex + 1}`,
      duration: lec.duration || "05:00",
      type: lec.type === "article" ? "article" : "video",
      isPreview: Boolean(lec.isPreview),
      videoUrl: lec.videoUrl || lec.videoPreviewUrl || "",
    }));

    return {
      title: (section.title || "").trim() || `Chương ${sectionIndex + 1}`,
      lessons: lessonItems.map((l) => l.title),
      lessonItems,
    };
  });

  const outcomes = (item.learningOutcomes ?? []).filter(
    (entry) => typeof entry === "string" && entry.trim() !== ""
  );
  const requirements = (item.requirements ?? []).filter(
    (entry) => typeof entry === "string" && entry.trim() !== ""
  );

  return {
    description:
      (item.description || "").trim() ||
      (item.subtitle || "").trim() ||
      "Khóa học thực hành chi tiết từng bước từ giảng viên.",
    outcomes:
      outcomes.length > 0
        ? outcomes
        : ["Nắm vững kiến thức cốt lõi và thực hành theo từng chương."],
    requirements:
      requirements.length > 0
        ? requirements
        : ["Máy tính có kết nối Internet."],
    curriculum,
    hasCertificate: item.hasCertificate,
    downloadableResources: item.downloadableResources,
    practiceTests: item.practiceTests,
  };
}

export function useStoredInstructorCourses(): StoredInstructorCourse[] {
  const rawCourses = useSyncExternalStore(
    subscribeToCourses,
    getCoursesRawSnapshot,
    () => ""
  );

  return useMemo(() => {
    if (!rawCourses) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(rawCourses);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed.filter(
        (item): item is StoredInstructorCourse =>
          Boolean(item && typeof item === "object")
      );
    } catch {
      return [];
    }
  }, [rawCourses]);
}

export function useCatalogCourses(): Course[] {
  const stored = useStoredInstructorCourses();
  const [resolvedThumbnails, setResolvedThumbnails] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    let disposed = false;
    let createdUrls: string[] = [];
    const mediaKeys = new Set<string>();

    stored.forEach((item) => {
      if (typeof item.thumbnailUrl === "string" && item.thumbnailUrl.startsWith("media:")) {
        mediaKeys.add(item.thumbnailUrl);
      }
    });

    if (mediaKeys.size === 0) {
      return;
    }

    Promise.all(
      [...mediaKeys].map(async (key) => {
        const blob = await getMediaBlob(key);
        if (!blob) return [key, ""] as const;
        const objectUrl = URL.createObjectURL(blob);
        return [key, objectUrl] as const;
      })
    )
      .then((entries) => {
        if (disposed) {
          entries.forEach(([, url]) => {
            if (url) URL.revokeObjectURL(url);
          });
          return;
        }
        const nextMap: Record<string, string> = {};
        createdUrls = [];
        entries.forEach(([key, url]) => {
          if (url) {
            nextMap[key] = url;
            createdUrls.push(url);
          }
        });
        setResolvedThumbnails(nextMap);
      })
      .catch(() => {
        if (!disposed) setResolvedThumbnails({});
      });

    return () => {
      disposed = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [stored]);

  return useMemo(() => {
    const customCourses = stored
      .map((item, index) => toCatalogCourse(item, index, resolvedThumbnails))
      .filter((item): item is Course => item !== null);

    return [...customCourses, ...courses];
  }, [resolvedThumbnails, stored]);
}

export function useLocalCatalogCourse(courseId: string): {
  course: Course | null;
  details: CourseDetails | null;
  resolvedMedia: Record<string, string>;
  ready: boolean;
} {
  const rawCourses = useSyncExternalStore(
    subscribeToCourses,
    getCoursesRawSnapshot,
    () => "__SSR__"
  );

  const matched = useMemo(() => {
    if (rawCourses === "__SSR__") {
      return { ready: false, storedItem: null, index: -1 };
    }
    if (!rawCourses) {
      return { ready: true, storedItem: null, index: -1 };
    }

    try {
      const parsed: unknown = JSON.parse(rawCourses);
      if (!Array.isArray(parsed)) {
        return { ready: true, storedItem: null, index: -1 };
      }

      const index = parsed.findIndex(
        (item) =>
          item &&
          typeof item === "object" &&
          String((item as StoredInstructorCourse).id) === String(courseId)
      );
      if (index === -1) {
        return { ready: true, storedItem: null, index: -1 };
      }

      return {
        ready: true,
        storedItem: parsed[index] as StoredInstructorCourse,
        index,
      };
    } catch {
      return { ready: true, storedItem: null, index: -1 };
    }
  }, [courseId, rawCourses]);

  const [resolvedMedia, setResolvedMedia] = useState<Record<string, string>>(
    {}
  );

  const details = useMemo(
    () =>
      matched.storedItem ? toCatalogCourseDetails(matched.storedItem) : null,
    [matched.storedItem]
  );

  useEffect(() => {
    if (!matched.storedItem || !details) {
      return;
    }

    let disposed = false;
    let createdUrls: string[] = [];
    const mediaKeys = new Set<string>();

    if (
      typeof matched.storedItem.thumbnailUrl === "string" &&
      matched.storedItem.thumbnailUrl.startsWith("media:")
    ) {
      mediaKeys.add(matched.storedItem.thumbnailUrl);
    }

    details.curriculum.forEach((section) => {
      section.lessonItems?.forEach((lesson) => {
        if (lesson.videoUrl?.startsWith("media:")) {
          mediaKeys.add(lesson.videoUrl);
        }
      });
    });

    if (mediaKeys.size === 0) {
      return;
    }

    Promise.all(
      [...mediaKeys].map(async (key) => {
        const blob = await getMediaBlob(key);
        if (!blob) return [key, ""] as const;
        const objectUrl = URL.createObjectURL(blob);
        return [key, objectUrl] as const;
      })
    )
      .then((entries) => {
        if (disposed) {
          entries.forEach(([, url]) => {
            if (url) URL.revokeObjectURL(url);
          });
          return;
        }
        const nextMap: Record<string, string> = {};
        createdUrls = [];
        entries.forEach(([key, url]) => {
          if (url) {
            nextMap[key] = url;
            createdUrls.push(url);
          }
        });
        setResolvedMedia(nextMap);
      })
      .catch(() => {
        if (!disposed) setResolvedMedia({});
      });

    return () => {
      disposed = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [details, matched.storedItem]);

  const course = useMemo(() => {
    if (!matched.storedItem) return null;
    return toCatalogCourse(
      { ...matched.storedItem, status: "published" },
      matched.index,
      resolvedMedia
    );
  }, [matched.index, matched.storedItem, resolvedMedia]);

  return {
    course,
    details,
    resolvedMedia,
    ready: matched.ready,
  };
}
