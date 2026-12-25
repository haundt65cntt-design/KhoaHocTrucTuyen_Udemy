"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  courseDetails as staticCourseDetails,
  courses as staticCourses,
  type Course,
  type CourseDetails,
  type CurriculumLesson,
  type CurriculumSection,
} from "./course-catalog";
import { type AuthUser } from "./auth-api";
import { type ServerCourseSnapshot } from "./course-meta-store";
import { getMediaBlob } from "./media-store";
import { getCoursePurchaseStatus } from "./student-store";
import { useAuthSession } from "./use-auth-session";
import { useStudentStore } from "./use-student-store";
import { ApiRequestError } from "../services/api";
import {
  getCategories,
  type BackendCategory,
} from "../services/categories-api";
import {
  deleteCourseApi,
  getCourseById,
  getMyCourses,
  getPublicCourses,
  type BackendCourseDetail,
  type BackendCourseListItem,
} from "../services/courses-api";
import {
  getCourseSections,
  getSectionLessons,
  type BackendLesson,
  type BackendSection,
} from "../services/curriculum-api";
import { getMyOrdersApi } from "../services/payments-api";
import { getCourseReviewsApi } from "../services/reviews-api";

export type { ServerCourseSnapshot };

export const INSTRUCTOR_COURSES_KEY = "instructor_created_courses";
export const INSTRUCTOR_COURSES_EVENT = "instructor-courses-change";
const COURSE_EXTRA_DETAILS_KEY = "course_extra_details";
const COURSE_CURRICULUM_CACHE_KEY = "course_curriculum_cache";
const DELETED_COURSES_KEY = "deleted_course_ids";

export function getLocalDeletedCourseIds(): Set<string> {
  if (typeof window === "undefined") {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(DELETED_COURSES_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.map((item) => String(item).trim()).filter(Boolean));
  } catch {
    return new Set();
  }
}

export function isCourseMarkedDeletedLocally(
  courseId: string | number,
): boolean {
  return getLocalDeletedCourseIds().has(String(courseId).trim());
}

export function markCourseDeletedLocally(courseId: string | number): void {
  if (typeof window === "undefined") {
    return;
  }
  const idStr = String(courseId).trim();
  if (!idStr) return;
  try {
    const next = getLocalDeletedCourseIds();
    next.add(idStr);
    window.localStorage.setItem(DELETED_COURSES_KEY, JSON.stringify([...next]));
  } catch {
    // Bỏ qua nếu không lưu được vào localStorage
  }
}

type CachedCurriculumEntry = {
  sections: BackendSection[];
  lessonsBySection: Record<string, BackendLesson[]>;
};

export function saveCourseCurriculumCache(
  courseId: string | number,
  sections: BackendSection[],
  lessonsBySection: Map<number, BackendLesson[]> | Record<number, BackendLesson[]>,
): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const raw = window.localStorage.getItem(COURSE_CURRICULUM_CACHE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const store =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? { ...(parsed as Record<string, CachedCurriculumEntry>) }
        : {};
    const lessonsRecord: Record<string, BackendLesson[]> = {};
    if (lessonsBySection instanceof Map) {
      lessonsBySection.forEach((list, secId) => {
        lessonsRecord[String(secId)] = list;
      });
    } else {
      Object.entries(lessonsBySection).forEach(([secId, list]) => {
        lessonsRecord[String(secId)] = list;
      });
    }
    const nextEntry: CachedCurriculumEntry = {
      sections,
      lessonsBySection: lessonsRecord,
    };
    const key = String(courseId);
    if (JSON.stringify(store[key]) === JSON.stringify(nextEntry)) {
      return;
    }
    store[key] = nextEntry;
    window.localStorage.setItem(COURSE_CURRICULUM_CACHE_KEY, JSON.stringify(store));
    void syncCourseMetaToServer(courseId, {
      sections,
      lessonsBySection: lessonsRecord,
    });
  } catch {
    // Bỏ qua nếu không lưu được vào localStorage
  }
}

export function getCourseCurriculumCache(courseId: string | number): {
  sections: BackendSection[];
  lessonsBySection: Map<number, BackendLesson[]>;
} | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(COURSE_CURRICULUM_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const entry = (parsed as Record<string, unknown>)[String(courseId)];
    if (!entry || typeof entry !== "object") return null;
    const rec = entry as Partial<CachedCurriculumEntry>;
    const sections = Array.isArray(rec.sections) ? rec.sections : [];
    const lessonsMap = new Map<number, BackendLesson[]>();
    if (rec.lessonsBySection && typeof rec.lessonsBySection === "object") {
      Object.entries(rec.lessonsBySection).forEach(([secId, list]) => {
        const numId = Number(secId);
        if (Number.isFinite(numId) && Array.isArray(list)) {
          lessonsMap.set(numId, list);
        }
      });
    }
    if (sections.length === 0) {
      return null;
    }
    return { sections, lessonsBySection: lessonsMap };
  } catch {
    return null;
  }
}

export interface CourseExtraDetails {
  learningOutcomes?: string[];
  requirements?: string[];
  targetAudiences?: string[];
}

function normalizeExtraList(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function getCourseExtraDetails(
  courseId: string | number,
): CourseExtraDetails | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(COURSE_EXTRA_DETAILS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const entry = (parsed as Record<string, unknown>)[String(courseId)];
    if (!entry || typeof entry !== "object") return null;
    const rec = entry as Record<string, unknown>;
    return {
      learningOutcomes: normalizeExtraList(rec.learningOutcomes),
      requirements: normalizeExtraList(rec.requirements),
      targetAudiences: normalizeExtraList(rec.targetAudiences),
    };
  } catch {
    return null;
  }
}

export function saveCourseExtraDetails(
  courseId: string | number,
  details: CourseExtraDetails,
): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const raw = window.localStorage.getItem(COURSE_EXTRA_DETAILS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const store =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? { ...(parsed as Record<string, CourseExtraDetails>) }
        : {};
    const normalizedExtra: CourseExtraDetails = {
      learningOutcomes: normalizeExtraList(details.learningOutcomes),
      requirements: normalizeExtraList(details.requirements),
      targetAudiences: normalizeExtraList(details.targetAudiences),
    };
    store[String(courseId)] = normalizedExtra;
    window.localStorage.setItem(COURSE_EXTRA_DETAILS_KEY, JSON.stringify(store));
    void syncCourseMetaToServer(courseId, { extraDetails: normalizedExtra });
    window.dispatchEvent(new Event(INSTRUCTOR_COURSES_EVENT));
  } catch {
    // Bỏ qua nếu không lưu được vào localStorage
  }
}

export async function blobToCompactDataUrl(blob: Blob): Promise<string> {
  if (typeof window === "undefined") {
    return "";
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = objectUrl;
    });

    const maxW = 720;
    const maxH = 450;
    const scale = Math.min(1, maxW / (img.width || maxW), maxH / (img.height || maxH));
    const width = Math.max(1, Math.round((img.width || maxW) * scale));
    const height = Math.max(1, Math.round((img.height || maxH) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return "";
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } catch {
    if (blob.size <= 350 * 1024) {
      return await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => resolve("");
        reader.readAsDataURL(blob);
      });
    }
    return "";
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function syncCourseMetaToServer(
  courseId: string | number,
  payload: {
    sections?: BackendSection[];
    lessonsBySection?: Map<number, BackendLesson[]> | Record<string, BackendLesson[]>;
    extraDetails?: CourseExtraDetails;
    thumbnailDataUrl?: string;
    clearThumbnail?: boolean;
    isDeleted?: boolean;
    deletedAt?: string;
    courseSnapshot?: ServerCourseSnapshot;
  },
): Promise<void> {
  if (typeof window === "undefined") {
    return;
  }
  const idStr = String(courseId).trim();
  if (!idStr) {
    return;
  }

  let lessonsRecord: Record<string, BackendLesson[]> | undefined;
  if (payload.lessonsBySection instanceof Map) {
    lessonsRecord = {};
    payload.lessonsBySection.forEach((list, secId) => {
      lessonsRecord![String(secId)] = list;
    });
  } else if (payload.lessonsBySection) {
    lessonsRecord = payload.lessonsBySection;
  }

  try {
    await fetch(`/api/course-meta/${encodeURIComponent(idStr)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sections: payload.sections,
        lessonsBySection: lessonsRecord,
        extraDetails: payload.extraDetails,
        thumbnailDataUrl: payload.thumbnailDataUrl,
        clearThumbnail: payload.clearThumbnail,
        isDeleted: payload.isDeleted,
        deletedAt: payload.deletedAt,
        courseSnapshot: payload.courseSnapshot,
      }),
    });
  } catch {
    // Bỏ qua nếu server cache tạm thời không phản hồi
  }
}

export async function fetchServerCourseMeta(courseId: string | number): Promise<{
  sections: BackendSection[];
  lessonsBySection: Map<number, BackendLesson[]>;
  extraDetails: CourseExtraDetails | null;
  thumbnailDataUrl: string;
  isDeleted: boolean;
  deletedAt: string;
  courseSnapshot: ServerCourseSnapshot | null;
} | null> {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const res = await fetch(
      `/api/course-meta/${encodeURIComponent(String(courseId))}`,
      { cache: "no-store" },
    );
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as {
      sections?: unknown;
      lessonsBySection?: unknown;
      extraDetails?: unknown;
      thumbnailDataUrl?: unknown;
      isDeleted?: unknown;
      deletedAt?: unknown;
      courseSnapshot?: unknown;
    };
    const sections = Array.isArray(data.sections)
      ? (data.sections as BackendSection[])
      : [];
    const lessonsMap = new Map<number, BackendLesson[]>();
    if (
      data.lessonsBySection &&
      typeof data.lessonsBySection === "object" &&
      !Array.isArray(data.lessonsBySection)
    ) {
      Object.entries(data.lessonsBySection as Record<string, unknown>).forEach(
        ([secId, list]) => {
          const numId = Number(secId);
          if (Number.isFinite(numId) && Array.isArray(list)) {
            lessonsMap.set(numId, list as BackendLesson[]);
          }
        },
      );
    }
    const extraRaw =
      data.extraDetails &&
      typeof data.extraDetails === "object" &&
      !Array.isArray(data.extraDetails)
        ? (data.extraDetails as CourseExtraDetails)
        : null;
    const thumbnailDataUrl =
      typeof data.thumbnailDataUrl === "string" ? data.thumbnailDataUrl : "";
    const isDeleted = data.isDeleted === true;
    const deletedAt = typeof data.deletedAt === "string" ? data.deletedAt : "";
    const courseSnapshot =
      data.courseSnapshot &&
      typeof data.courseSnapshot === "object" &&
      !Array.isArray(data.courseSnapshot)
        ? (data.courseSnapshot as ServerCourseSnapshot)
        : null;

    return {
      sections,
      lessonsBySection: lessonsMap,
      extraDetails: extraRaw,
      thumbnailDataUrl,
      isDeleted,
      deletedAt,
      courseSnapshot,
    };
  } catch {
    return null;
  }
}

export type ServerDeletedCourseEntry = {
  snapshot: ServerCourseSnapshot;
  thumbnailDataUrl?: string;
  deletedAt?: string;
};

export async function fetchServerCatalogMeta(): Promise<{
  thumbnails: Record<string, string>;
  deletedIds: string[];
  deletedCourses: Record<string, ServerDeletedCourseEntry>;
}> {
  if (typeof window === "undefined") {
    return { thumbnails: {}, deletedIds: [], deletedCourses: {} };
  }
  try {
    const res = await fetch("/api/course-meta", { cache: "no-store" });
    if (!res.ok) {
      return { thumbnails: {}, deletedIds: [], deletedCourses: {} };
    }
    const data = (await res.json()) as {
      thumbnails?: Record<string, unknown>;
      deletedIds?: unknown;
      deletedCourses?: Record<string, unknown>;
    };
    const thumbnails: Record<string, string> = {};
    if (data.thumbnails && typeof data.thumbnails === "object") {
      Object.entries(data.thumbnails).forEach(([id, url]) => {
        if (typeof url === "string" && url) {
          thumbnails[`media:thumbnail:${id}`] = url;
        }
      });
    }
    const deletedIds = Array.isArray(data.deletedIds)
      ? data.deletedIds.map((id) => String(id).trim()).filter(Boolean)
      : [];
    const deletedCourses: Record<string, ServerDeletedCourseEntry> = {};
    if (data.deletedCourses && typeof data.deletedCourses === "object") {
      Object.entries(data.deletedCourses).forEach(([id, entry]) => {
        if (
          entry &&
          typeof entry === "object" &&
          "snapshot" in entry &&
          entry.snapshot &&
          typeof entry.snapshot === "object"
        ) {
          deletedCourses[id] = entry as ServerDeletedCourseEntry;
        }
      });
    }
    return { thumbnails, deletedIds, deletedCourses };
  } catch {
    return { thumbnails: {}, deletedIds: [], deletedCourses: {} };
  }
}

export interface StoredLectureItem {
  id?: string;
  vodLessonId?: string | number;
  videoStatus?: "UPLOADING" | "PROCESSING" | "READY" | "FAILED";
  title?: string;
  duration?: string;
  type?: "video" | "article";
  isPreview?: boolean;
  videoUrl?: string;
  videoFileName?: string;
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
  targetAudiences?: string[];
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

function isUsableRemoteImage(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:image/")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.toLowerCase() === "example.com") {
      return "";
    }
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed;
    }
    return "";
  } catch {
    return "";
  }
}

function inferCategoryFromSlugOrTitle(
  slug: string,
  title: string,
): string {
  const haystack = `${slug} ${title}`.toLowerCase();
  if (
    haystack.includes("figma") ||
    haystack.includes("photoshop") ||
    haystack.includes("thiet-ke") ||
    haystack.includes("ui")
  ) {
    return "Thiết kế";
  }
  if (haystack.includes("kinh-doanh") || haystack.includes("quan-tri")) {
    return "Kinh doanh";
  }
  if (haystack.includes("marketing") || haystack.includes("seo")) {
    return "Marketing";
  }
  if (
    haystack.includes("quan-ly-thoi-gian") ||
    haystack.includes("ky-nang") ||
    haystack.includes("phat-trien-ban-than")
  ) {
    return "Phát triển bản thân";
  }
  return "Lập trình";
}

function formatDurationSeconds(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) {
    return "05:00";
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function canAccessFullCourseContent(
  user: AuthUser | null | undefined,
  course: Pick<Course, "ownerId" | "ownerEmail" | "instructor"> | null | undefined,
): boolean {
  if (!user || !course) {
    return false;
  }
  const normalizedRole = user.role?.trim().toUpperCase();
  if (normalizedRole === "ADMIN") {
    return true;
  }
  if (course.ownerId !== undefined && course.ownerId === user.id) {
    return true;
  }
  if (
    course.ownerEmail &&
    user.email &&
    course.ownerEmail.trim().toLowerCase() === user.email.trim().toLowerCase()
  ) {
    return true;
  }
  if (
    user.role === "GiangVien" &&
    course.instructor &&
    user.name &&
    course.instructor.trim().toLowerCase() === user.name.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

export function mapBackendListItemToCourse(
  item: BackendCourseListItem,
  resolvedMedia: Record<string, string> = {},
): Course {
  const category = inferCategoryFromSlugOrTitle(item.slug || "", item.title || "");
  const cover = CATEGORY_COVER[category] ?? CATEGORY_COVER["Lập trình"];
  const priceAmount = Number(item.price) || 0;
  const localThumb = resolvedMedia[`media:thumbnail:${item.id}`] || "";
  const usableImage = localThumb || isUsableRemoteImage(item.thumbnailUrl);

  return {
    id: item.id,
    ownerId: item.instructor?.id,
    titleKey: "courseWeb",
    customTitle: item.title,
    customCategory: category,
    hasCustomThumbnail: Boolean(usableImage),
    instructor: item.instructor?.fullName || "Giảng viên Udemy",
    category,
    rating: "0.0",
    reviews: "0",
    students: "1.200",
    studentCount: 1200,
    price:
      priceAmount <= 0
        ? "Miễn phí"
        : `${priceAmount.toLocaleString("vi-VN")}đ`,
    priceAmount,
    oldPrice:
      priceAmount > 0
        ? `${Math.round(priceAmount * 1.4).toLocaleString("vi-VN")}đ`
        : "",
    badge: "Mới",
    theme: cover.theme,
    image: usableImage || cover.image,
    mark: cover.mark,
  };
}

function buildCourseDetailsFromCurriculum(params: {
  courseId: number;
  sections: BackendSection[];
  lessonsBySection: Map<number, BackendLesson[]>;
  description?: string | null;
  shortDescription?: string | null;
  level?: string | null;
  extraOverride?: CourseExtraDetails | null;
}): CourseDetails {
  const {
    courseId,
    sections,
    lessonsBySection,
    description,
    shortDescription,
    level,
    extraOverride,
  } = params;

  let curriculum: CurriculumSection[] = sections.map((sec) => {
    const rawLessons = lessonsBySection.get(sec.maChuongHoc) ?? [];
    const lessonItems: CurriculumLesson[] = rawLessons.map((lesson) => ({
      id: String(lesson.maBaiHoc),
      vodLessonId: lesson.loaiBaiHoc === "Video" ? lesson.maBaiHoc : undefined,
      videoStatus: lesson.trangThaiVideo ?? undefined,
      title: lesson.tenBaiHoc,
      duration: formatDurationSeconds(lesson.thoiLuongGiay),
      type: lesson.loaiBaiHoc === "VanBan" ? "article" : "video",
      isPreview: Boolean(lesson.laBaiHocXemThu),
      videoUrl:
        lesson.duongDanHLS || lesson.trangThaiVideo === "READY"
          ? `/vod/lessons/${lesson.maBaiHoc}/hls/master.m3u8`
          : lesson.duongDanNoiDung ?? "",
    }));

    return {
      title: sec.tenChuong,
      lessons: lessonItems.map((l) => l.title),
      lessonItems,
    };
  });

  if (curriculum.length === 0) {
    const fallbackStatic = staticCourseDetails[courseId];
    if (fallbackStatic?.curriculum?.length) {
      curriculum = fallbackStatic.curriculum;
    } else {
      curriculum = [
        {
          title: "Chương 1: Tổng quan & Giới thiệu khóa học",
          lessons: ["Giới thiệu nội dung và mục tiêu khóa học"],
          lessonItems: [
            {
              id: `preview-${courseId}-1`,
              vodLessonId: courseId,
              title: "Giới thiệu nội dung và mục tiêu khóa học",
              duration: "05:00",
              type: "video",
              isPreview: true,
              videoUrl: `/vod/lessons/${courseId}/hls/master.m3u8`,
            },
          ],
        },
      ];
    }
  }

  const localExtra = getCourseExtraDetails(courseId);
  const customOutcomes =
    localExtra?.learningOutcomes && localExtra.learningOutcomes.length > 0
      ? localExtra.learningOutcomes
      : extraOverride?.learningOutcomes ?? [];
  const customRequirements =
    localExtra?.requirements && localExtra.requirements.length > 0
      ? localExtra.requirements
      : extraOverride?.requirements ?? [];
  const customAudiences =
    localExtra?.targetAudiences && localExtra.targetAudiences.length > 0
      ? localExtra.targetAudiences
      : extraOverride?.targetAudiences ?? [];

  return {
    description:
      description?.trim() ||
      shortDescription?.trim() ||
      "Khóa học thực hành chi tiết từng bước từ giảng viên.",
    outcomes:
      customOutcomes.length > 0
        ? customOutcomes
        : [
            shortDescription?.trim() ||
              "Nắm vững kiến thức cốt lõi và thực hành theo từng chương.",
            `Trình độ phù hợp: ${level || "Mọi trình độ"}.`,
          ],
    requirements: customRequirements,
    targetAudiences: customAudiences,
    curriculum,
    hasCertificate: true,
    downloadableResources: 4,
    practiceTests: 1,
  };
}

export function mapDeletedSnapshotToCourse(
  snapshot: ServerCourseSnapshot,
  thumbnailDataUrl = "",
): Course {
  const mappedCategory =
    CATEGORY_MAP[snapshot.category || ""] ??
    (snapshot.category && CATEGORY_COVER[snapshot.category]
      ? snapshot.category
      : "Lập trình");
  const cover = CATEGORY_COVER[mappedCategory] ?? CATEGORY_COVER["Lập trình"];
  const priceAmount = Number(snapshot.priceAmount) || 0;
  const oldPriceAmount = Number(snapshot.oldPriceAmount) || 0;
  const usableImage = isUsableRemoteImage(thumbnailDataUrl);

  return {
    id: snapshot.id,
    ownerId: snapshot.ownerId,
    ownerEmail: snapshot.ownerEmail,
    titleKey: "courseWeb",
    customTitle: snapshot.title,
    customCategory: snapshot.customCategory || mappedCategory,
    hasCustomThumbnail: Boolean(usableImage),
    instructor: snapshot.instructor || "Giảng viên Udemy",
    category: mappedCategory,
    rating: "0.0",
    reviews: "0",
    students: "1.200",
    studentCount: 1200,
    price:
      priceAmount <= 0
        ? "Miễn phí"
        : `${priceAmount.toLocaleString("vi-VN")}đ`,
    priceAmount,
    oldPrice:
      oldPriceAmount > priceAmount
        ? `${oldPriceAmount.toLocaleString("vi-VN")}đ`
        : "",
    badge: snapshot.badge || "Đã ngừng bán",
    theme: cover.theme,
    image: usableImage || cover.image,
    mark: cover.mark,
  };
}

export function mapDeletedSnapshotToCatalog(params: {
  snapshot: ServerCourseSnapshot;
  sections: BackendSection[];
  lessonsBySection: Map<number, BackendLesson[]>;
  thumbnailDataUrl?: string;
  extraOverride?: CourseExtraDetails | null;
}): { course: Course; details: CourseDetails } {
  const { snapshot, sections, lessonsBySection, thumbnailDataUrl, extraOverride } =
    params;
  const course = mapDeletedSnapshotToCourse(snapshot, thumbnailDataUrl);
  const details = buildCourseDetailsFromCurriculum({
    courseId: snapshot.id,
    sections,
    lessonsBySection,
    description: snapshot.description,
    level: snapshot.level,
    extraOverride,
  });
  return { course, details };
}

export function mapBackendDetailToCatalog(
  detail: BackendCourseDetail,
  categories: BackendCategory[] = [],
  sections: BackendSection[] = [],
  lessonsBySection: Map<number, BackendLesson[]> = new Map(),
  resolvedMedia: Record<string, string> = {},
  extraOverride: CourseExtraDetails | null = null,
): { course: Course; details: CourseDetails } {
  const matchedCat =
    detail.danhMuc?.tenDanhMuc ??
    categories.find((c) => c.maDanhMuc === detail.maDanhMuc)?.tenDanhMuc ??
    inferCategoryFromSlugOrTitle(detail.duongDan || "", detail.tenKhoaHoc || "");
  const mappedCategory = CATEGORY_MAP[matchedCat] ?? "Lập trình";
  const cover = CATEGORY_COVER[mappedCategory] ?? CATEGORY_COVER["Lập trình"];

  const originalPrice = Number(detail.giaGoc) || 0;
  const salePrice =
    detail.giaKhuyenMai !== null && detail.giaKhuyenMai !== undefined
      ? Number(detail.giaKhuyenMai) || 0
      : originalPrice;
  const priceAmount = salePrice > 0 || detail.giaKhuyenMai !== null ? salePrice : originalPrice;
  const localThumb = resolvedMedia[`media:thumbnail:${detail.maKhoaHoc}`] || "";
  const usableImage = localThumb || isUsableRemoteImage(detail.anhBia);

  const course: Course = {
    id: detail.maKhoaHoc,
    ownerId: detail.maGiangVien,
    ownerEmail: detail.giangVien?.email,
    titleKey: "courseWeb",
    customTitle: detail.tenKhoaHoc,
    customCategory: matchedCat,
    hasCustomThumbnail: Boolean(usableImage),
    instructor: detail.giangVien?.hoTen || "Giảng viên Udemy",
    category: mappedCategory,
    rating: "0.0",
    reviews: "0",
    students: "1.200",
    studentCount: 1200,
    price:
      priceAmount <= 0
        ? "Miễn phí"
        : `${priceAmount.toLocaleString("vi-VN")}đ`,
    priceAmount,
    oldPrice:
      originalPrice > priceAmount
        ? `${originalPrice.toLocaleString("vi-VN")}đ`
        : "",
    badge: detail.trangThai === "DaDuyet" ? "Đã xuất bản" : "Khóa học",
    theme: cover.theme,
    image: usableImage || cover.image,
    mark: cover.mark,
  };

  const details = buildCourseDetailsFromCurriculum({
    courseId: detail.maKhoaHoc,
    sections,
    lessonsBySection,
    description: detail.moTaChiTiet,
    shortDescription: detail.moTaNgan,
    level: detail.trinhDo,
    extraOverride,
  });

  return { course, details };
}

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
    ownerEmail: item.ownerEmail,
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
  const targetAudiences = (item.targetAudiences ?? []).filter(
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
    requirements,
    targetAudiences,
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

export function useCatalogCourses(options?: {
  includeDeleted?: boolean;
}): Course[] {
  const includeDeleted = Boolean(options?.includeDeleted);
  const stored = useStoredInstructorCourses();
  const [resolvedThumbnails, setResolvedThumbnails] = useState<
    Record<string, string>
  >({});
  const [serverCatalogMeta, setServerCatalogMeta] = useState<{
    thumbnails: Record<string, string>;
    deletedIds: string[];
    deletedCourses: Record<string, ServerDeletedCourseEntry>;
  }>({ thumbnails: {}, deletedIds: [], deletedCourses: {} });
  const [backendRawCourses, setBackendRawCourses] = useState<
    BackendCourseListItem[]
  >([]);
  const [backendReviewStats, setBackendReviewStats] = useState<
    Map<number, { avg: number; count: number }>
  >(() => new Map());
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    const onInstructorCoursesChange = () => {
      setRefreshNonce((prev) => prev + 1);
    };
    const onFocus = () => {
      setRefreshNonce((prev) => prev + 1);
    };
    window.addEventListener(
      INSTRUCTOR_COURSES_EVENT,
      onInstructorCoursesChange,
    );
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener(
        INSTRUCTOR_COURSES_EVENT,
        onInstructorCoursesChange,
      );
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getPublicCourses(1, 100)
      .then(async (res) => {
        if (cancelled) return;
        setBackendRawCourses(res.items);
        setBackendReviewStats(new Map());

        const statsEntries = await Promise.all(
          res.items.map(async (item) => {
            try {
              const reviews = await getCourseReviewsApi(item.id);
              const count = reviews.length;
              const avg =
                count > 0
                  ? reviews.reduce(
                      (sum, review) => sum + Number(review.soSao || 0),
                      0,
                    ) / count
                  : 0;
              return { id: item.id, avg, count };
            } catch {
              return null;
            }
          }),
        );
        if (cancelled) return;
        setBackendReviewStats(
          new Map(
            statsEntries
              .filter(
                (
                  entry,
                ): entry is { id: number; avg: number; count: number } =>
                  entry !== null,
              )
              .map(({ id, avg, count }) => [id, { avg, count }]),
          ),
        );
      })
      .catch(() => {
        // Giữ danh sách mẫu nếu chưa kết nối được API công khai
      });
    return () => {
      cancelled = true;
    };
  }, [refreshNonce]);

  useEffect(() => {
    let cancelled = false;
    fetchServerCatalogMeta()
      .then((meta) => {
        if (!cancelled) {
          setServerCatalogMeta(meta);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [refreshNonce]);

  useEffect(() => {
    let disposed = false;
    let createdUrls: string[] = [];
    const mediaKeys = new Set<string>();

    stored.forEach((item) => {
      if (
        typeof item.thumbnailUrl === "string" &&
        item.thumbnailUrl.startsWith("media:")
      ) {
        mediaKeys.add(item.thumbnailUrl);
      }
    });

    backendRawCourses.forEach((item) => {
      mediaKeys.add(`media:thumbnail:${item.id}`);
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
      }),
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
  }, [backendRawCourses, refreshNonce, stored]);

  return useMemo(() => {
    const mergedThumbnails = {
      ...serverCatalogMeta.thumbnails,
      ...resolvedThumbnails,
    };
    const deletedSet = new Set<string>([
      ...serverCatalogMeta.deletedIds,
      ...getLocalDeletedCourseIds(),
    ]);
    const backendCourses = backendRawCourses.map((item) => {
      const course = mapBackendListItemToCourse(item, mergedThumbnails);
      const stats = backendReviewStats.get(item.id);
      if (!stats) return course;
      return {
        ...course,
        rating: stats.count > 0 ? stats.avg.toFixed(1) : "0.0",
        reviews: String(stats.count),
      };
    });
    const customCourses = stored
      .map((item, index) => toCatalogCourse(item, index, mergedThumbnails))
      .filter((item): item is Course => item !== null);

    const mergedById = new Map<number, Course>();
    for (const course of staticCourses) {
      mergedById.set(course.id, course);
    }
    for (const course of backendCourses) {
      mergedById.set(course.id, course);
    }
    for (const course of customCourses) {
      mergedById.set(course.id, course);
    }

    if (includeDeleted) {
      Object.entries(serverCatalogMeta.deletedCourses).forEach(([idStr, entry]) => {
        if (!mergedById.has(entry.snapshot.id)) {
          mergedById.set(
            entry.snapshot.id,
            mapDeletedSnapshotToCourse(
              entry.snapshot,
              entry.thumbnailDataUrl ||
                mergedThumbnails[`media:thumbnail:${idStr}`] ||
                "",
            ),
          );
        }
      });
      return Array.from(mergedById.values());
    }

    return Array.from(mergedById.values()).filter(
      (course) => !deletedSet.has(String(course.id)),
    );
  }, [
    backendRawCourses,
    backendReviewStats,
    includeDeleted,
    resolvedThumbnails,
    serverCatalogMeta,
    stored,
  ]);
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

export function useResolvedCourse(courseId: string): {
  course: Course | null;
  details: CourseDetails | null;
  resolvedMedia: Record<string, string>;
  ready: boolean;
} {
  const auth = useAuthSession();
  const { store: studentStore } = useStudentStore();
  const local = useLocalCatalogCourse(courseId);
  const [backendResult, setBackendResult] = useState<{
    courseId: string;
    ready: boolean;
    detail: BackendCourseDetail | null;
    categories: BackendCategory[];
    sections: BackendSection[];
    lessonsBySection: Map<number, BackendLesson[]>;
    instructorNameFallback: string;
    serverExtraDetails: CourseExtraDetails | null;
    serverThumbnailUrl: string;
    isDeleted: boolean;
    backendPurchased: boolean;
    serverSnapshot: ServerCourseSnapshot | null;
  }>({
    courseId: "",
    ready: false,
    detail: null,
    categories: [],
    sections: [],
    lessonsBySection: new Map(),
    instructorNameFallback: "",
    serverExtraDetails: null,
    serverThumbnailUrl: "",
    isDeleted: false,
    backendPurchased: false,
    serverSnapshot: null,
  });
  const [backendThumbState, setBackendThumbState] = useState<{
    courseId: string;
    url: string;
  }>({ courseId: "", url: "" });

  const canFetchCurriculum = auth.status === "signed-in";

  useEffect(() => {
    const numericId = Number(courseId);
    if (!courseId || !Number.isSafeInteger(numericId) || numericId <= 0) {
      return;
    }

    let disposed = false;
    let createdUrl = "";

    const loadThumb = () => {
      getMediaBlob(`media:thumbnail:${numericId}`)
        .then((blob) => {
          if (!blob) {
            if (!disposed) {
              setBackendThumbState({ courseId, url: "" });
            }
            return;
          }
          const objectUrl = URL.createObjectURL(blob);
          if (disposed) {
            URL.revokeObjectURL(objectUrl);
            return;
          }
          if (createdUrl) {
            URL.revokeObjectURL(createdUrl);
          }
          createdUrl = objectUrl;
          setBackendThumbState({ courseId, url: objectUrl });
        })
        .catch(() => {
          if (!disposed) {
            setBackendThumbState({ courseId, url: "" });
          }
        });
    };

    loadThumb();
    window.addEventListener(INSTRUCTOR_COURSES_EVENT, loadThumb);
    return () => {
      disposed = true;
      window.removeEventListener(INSTRUCTOR_COURSES_EVENT, loadThumb);
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [courseId]);

  useEffect(() => {
    const numericId = Number(courseId);
    if (
      !courseId ||
      !Number.isSafeInteger(numericId) ||
      numericId <= 0 ||
      auth.status === "loading"
    ) {
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        const [categories, serverMeta, ordersRes] = await Promise.all([
          getCategories().catch(() => []),
          fetchServerCourseMeta(numericId),
          canFetchCurriculum
            ? getMyOrdersApi(1, 100, "DaThanhToan").catch(() => ({
                items: [],
              }))
            : Promise.resolve({ items: [] }),
        ]);

        const backendPurchased = ordersRes.items.some(
          (order) =>
            order.trangThai === "DaThanhToan" &&
            order.chiTietDonHang?.some((item) => item.maKhoaHoc === numericId),
        );
        const isDeleted = Boolean(
          serverMeta?.isDeleted || isCourseMarkedDeletedLocally(numericId),
        );

        let detail: BackendCourseDetail | null = null;
        try {
          detail = await getCourseById(numericId);
        } catch {
          if (canFetchCurriculum) {
            const myCourses = await getMyCourses().catch(() => []);
            detail =
              myCourses.find((item) => item.maKhoaHoc === numericId) ?? null;
          }
        }
        if (cancelled) return;

        let sections: BackendSection[] = [];
        const lessonsBySection = new Map<number, BackendLesson[]>();
        let loadedFromBackend = false;

        if (detail && canFetchCurriculum) {
          try {
            sections = await getCourseSections(numericId);
            await Promise.all(
              sections.map(async (sec) => {
                const secLessons = await getSectionLessons(
                  sec.maChuongHoc,
                ).catch(() => []);
                lessonsBySection.set(sec.maChuongHoc, secLessons);
              }),
            );
            if (sections.length > 0) {
              loadedFromBackend = true;
              saveCourseCurriculumCache(numericId, sections, lessonsBySection);
            }
          } catch {
            // Backend SectionsController hiện giới hạn GiangVien/Admin
          }
        }

        if (sections.length === 0) {
          const cached = getCourseCurriculumCache(numericId);
          if (cached) {
            sections = cached.sections;
            cached.lessonsBySection.forEach((list, secId) => {
              lessonsBySection.set(secId, list);
            });
          }
        }

        if (sections.length === 0 && serverMeta && serverMeta.sections.length > 0) {
          sections = serverMeta.sections;
          serverMeta.lessonsBySection.forEach((list, secId) => {
            lessonsBySection.set(secId, list);
          });
        }

        if (detail && sections.length > 0 && !isDeleted) {
          const localExtra = getCourseExtraDetails(numericId);
          const localThumbBlob = await getMediaBlob(
            `media:thumbnail:${numericId}`,
          ).catch(() => null);
          const compactThumb = localThumbBlob
            ? await blobToCompactDataUrl(localThumbBlob)
            : "";
          if (
            loadedFromBackend ||
            !serverMeta ||
            serverMeta.sections.length === 0 ||
            (!serverMeta.thumbnailDataUrl && compactThumb)
          ) {
            void syncCourseMetaToServer(numericId, {
              sections,
              lessonsBySection,
              extraDetails: localExtra ?? undefined,
              thumbnailDataUrl: compactThumb || undefined,
            });
          }
        }

        if (cancelled) return;
        let instructorNameFallback = detail?.giangVien?.hoTen ?? "";
        if (detail && !instructorNameFallback) {
          const publicList = await getPublicCourses(1, 50).catch(() => null);
          const matchedPublic = publicList?.items.find(
            (item) =>
              item.id === detail.maKhoaHoc ||
              item.instructor?.id === detail.maGiangVien,
          );
          if (matchedPublic?.instructor?.fullName) {
            instructorNameFallback = matchedPublic.instructor.fullName;
          }
        }

        if (cancelled) return;
        setBackendResult({
          courseId,
          ready: true,
          detail,
          categories,
          sections,
          lessonsBySection,
          instructorNameFallback,
          serverExtraDetails: serverMeta?.extraDetails ?? null,
          serverThumbnailUrl: serverMeta?.thumbnailDataUrl ?? "",
          isDeleted,
          backendPurchased,
          serverSnapshot: serverMeta?.courseSnapshot ?? null,
        });
      } catch {
        if (cancelled) return;
        setBackendResult({
          courseId,
          ready: true,
          detail: null,
          categories: [],
          sections: [],
          lessonsBySection: new Map(),
          instructorNameFallback: "",
          serverExtraDetails: null,
          serverThumbnailUrl: "",
          isDeleted: isCourseMarkedDeletedLocally(numericId),
          backendPurchased: false,
          serverSnapshot: null,
        });
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [auth.status, canFetchCurriculum, courseId]);

  const numericId = Number(courseId);
  const staticCourse = Number.isSafeInteger(numericId)
    ? staticCourses.find((item) => item.id === numericId) ?? null
    : null;
  const staticDetails = staticCourse
    ? staticCourseDetails[staticCourse.id] ?? null
    : null;

  const backendResolvedMedia = useMemo(() => {
    if (backendThumbState.courseId === courseId && backendThumbState.url) {
      return { [`media:thumbnail:${courseId}`]: backendThumbState.url };
    }
    if (
      backendResult.courseId === courseId &&
      backendResult.serverThumbnailUrl
    ) {
      return {
        [`media:thumbnail:${courseId}`]: backendResult.serverThumbnailUrl,
      };
    }
    return {};
  }, [
    backendResult.courseId,
    backendResult.serverThumbnailUrl,
    backendThumbState.courseId,
    backendThumbState.url,
    courseId,
  ]);

  const mappedBackend = useMemo(() => {
    if (backendResult.courseId !== courseId || !backendResult.detail) {
      return null;
    }
    const mapped = mapBackendDetailToCatalog(
      backendResult.detail,
      backendResult.categories,
      backendResult.sections,
      backendResult.lessonsBySection,
      backendResolvedMedia,
      backendResult.serverExtraDetails,
    );
    if (!backendResult.instructorNameFallback) return mapped;
    return {
      ...mapped,
      course: {
        ...mapped.course,
        instructor: backendResult.instructorNameFallback,
      },
    };
  }, [backendResolvedMedia, backendResult, courseId]);

  const mappedSnapshot = useMemo(() => {
    if (backendResult.courseId !== courseId || !backendResult.serverSnapshot) {
      return null;
    }
    return mapDeletedSnapshotToCatalog({
      snapshot: backendResult.serverSnapshot,
      sections: backendResult.sections,
      lessonsBySection: backendResult.lessonsBySection,
      thumbnailDataUrl:
        backendResolvedMedia[`media:thumbnail:${courseId}`] ||
        backendResult.serverThumbnailUrl,
      extraOverride: backendResult.serverExtraDetails,
    });
  }, [backendResolvedMedia, backendResult, courseId]);

  const isNumericCandidate =
    Boolean(courseId) && Number.isSafeInteger(numericId) && numericId > 0;
  const localPurchased =
    isNumericCandidate &&
    getCoursePurchaseStatus(studentStore, numericId) === "approved";
  const hasPurchased = localPurchased || backendResult.backendPurchased;
  const isDeleted =
    (backendResult.courseId === courseId && backendResult.isDeleted) ||
    isCourseMarkedDeletedLocally(courseId);

  if (isNumericCandidate && backendResult.courseId !== courseId) {
    return {
      course: null,
      details: null,
      resolvedMedia: backendResolvedMedia,
      ready: false,
    };
  }

  if (isDeleted && !hasPurchased) {
    return {
      course: null,
      details: null,
      resolvedMedia: {},
      ready: true,
    };
  }

  if (local.course && local.details) {
    return {
      course: local.course,
      details: local.details,
      resolvedMedia: local.resolvedMedia,
      ready: local.ready,
    };
  }

  if (mappedBackend) {
    return {
      course: mappedBackend.course,
      details: mappedBackend.details,
      resolvedMedia: backendResolvedMedia,
      ready: true,
    };
  }

  if (mappedSnapshot && hasPurchased) {
    return {
      course: mappedSnapshot.course,
      details: mappedSnapshot.details,
      resolvedMedia: backendResolvedMedia,
      ready: true,
    };
  }

  if (staticCourse && staticDetails) {
    return {
      course: staticCourse,
      details: staticDetails,
      resolvedMedia: {},
      ready: true,
    };
  }

  return {
    course: null,
    details: null,
    resolvedMedia: local.resolvedMedia,
    ready: local.ready && (!isNumericCandidate || backendResult.ready),
  };
}

export async function archiveAndDeleteCourse(params: {
  courseId: string | number;
  source: "backend" | "local";
  fallbackMeta?: {
    ownerId?: number;
    ownerEmail?: string;
    title?: string;
    category?: string;
    instructor?: string;
    priceAmount?: number;
  };
}): Promise<{ softDeletedOnly: boolean }> {
  const idStr = String(params.courseId).trim();
  const numericId = Number(idStr);
  let sections: BackendSection[] = [];
  const lessonsBySection = new Map<number, BackendLesson[]>();
  let extraDetails: CourseExtraDetails | undefined =
    getCourseExtraDetails(idStr) ?? undefined;
  let compactThumb = "";
  let courseSnapshot: ServerCourseSnapshot | undefined;

  if (params.source === "backend") {
    const [detailResult, categories] = await Promise.all([
      getCourseById(idStr).catch(async () => {
        const mine = await getMyCourses().catch(() => []);
        return mine.find((item) => String(item.maKhoaHoc) === idStr) ?? null;
      }),
      getCategories().catch(() => []),
    ]);

    try {
      sections = await getCourseSections(numericId);
      await Promise.all(
        sections.map(async (sec) => {
          const secLessons = await getSectionLessons(sec.maChuongHoc).catch(
            () => [],
          );
          lessonsBySection.set(sec.maChuongHoc, secLessons);
        }),
      );
    } catch {
      sections = [];
    }

    if (sections.length === 0) {
      const cached = getCourseCurriculumCache(idStr);
      if (cached) {
        sections = cached.sections;
        cached.lessonsBySection.forEach((list, secId) => {
          lessonsBySection.set(secId, list);
        });
      }
    }

    const existingBlob = await getMediaBlob(`media:thumbnail:${idStr}`).catch(
      () => null,
    );
    if (existingBlob) {
      compactThumb = await blobToCompactDataUrl(existingBlob);
    }

    if (detailResult) {
      const matchedCat =
        detailResult.danhMuc?.tenDanhMuc ??
        categories.find((c) => c.maDanhMuc === detailResult.maDanhMuc)
          ?.tenDanhMuc ??
        params.fallbackMeta?.category ??
        inferCategoryFromSlugOrTitle(
          detailResult.duongDan || "",
          detailResult.tenKhoaHoc || "",
        );
      const originalPrice = Number(detailResult.giaGoc) || 0;
      const salePrice =
        detailResult.giaKhuyenMai !== null &&
        detailResult.giaKhuyenMai !== undefined
          ? Number(detailResult.giaKhuyenMai) || 0
          : originalPrice;
      courseSnapshot = {
        id: detailResult.maKhoaHoc,
        ownerId: detailResult.maGiangVien,
        ownerEmail:
          detailResult.giangVien?.email ?? params.fallbackMeta?.ownerEmail,
        title: detailResult.tenKhoaHoc,
        category: CATEGORY_MAP[matchedCat] ?? "Lập trình",
        customCategory: matchedCat,
        instructor:
          detailResult.giangVien?.hoTen ||
          params.fallbackMeta?.instructor ||
          "Giảng viên Udemy",
        priceAmount: salePrice,
        oldPriceAmount: originalPrice > salePrice ? originalPrice : undefined,
        description:
          detailResult.moTaChiTiet?.trim() ||
          detailResult.moTaNgan?.trim() ||
          undefined,
        badge: "Đã ngừng bán",
        level: detailResult.trinhDo ?? undefined,
      };
    }
  } else if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(INSTRUCTOR_COURSES_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      const matched = Array.isArray(parsed)
        ? (parsed.find(
            (item) =>
              item &&
              typeof item === "object" &&
              "id" in item &&
              String((item as StoredInstructorCourse).id) === idStr,
          ) as StoredInstructorCourse | undefined)
        : undefined;
      if (matched) {
        const localSections = Array.isArray(matched.sections)
          ? matched.sections
          : [];
        sections = localSections.map((sec, sIdx) => {
          const secId = sIdx + 1;
          const lectures = Array.isArray(sec.lectures) ? sec.lectures : [];
          const mappedLessons: BackendLesson[] = lectures.map((lec, lIdx) => ({
            maBaiHoc: secId * 1000 + lIdx + 1,
            maChuongHoc: secId,
            tenBaiHoc: (lec.title || "").trim() || `Bài giảng ${lIdx + 1}`,
            loaiBaiHoc: lec.type === "article" ? "VanBan" : "Video",
            duongDanNoiDung: lec.videoUrl || lec.videoPreviewUrl || null,
            noiDungVanBan: null,
            thoiLuongGiay: 300,
            laBaiHocXemThu: Boolean(lec.isPreview),
            batBuocHoanThanh: true,
            thuTu: lIdx + 1,
            trangThaiVideo: lec.videoStatus ?? null,
          }));
          lessonsBySection.set(secId, mappedLessons);
          return {
            maChuongHoc: secId,
            maKhoaHoc: Number.isSafeInteger(numericId) ? numericId : 0,
            tenChuong: (sec.title || "").trim() || `Chương ${sIdx + 1}`,
            thuTu: sIdx + 1,
          };
        });
        extraDetails = {
          learningOutcomes: normalizeExtraList(matched.learningOutcomes),
          requirements: normalizeExtraList(matched.requirements),
          targetAudiences: normalizeExtraList(matched.targetAudiences),
        };
        if (
          typeof matched.thumbnailUrl === "string" &&
          matched.thumbnailUrl.startsWith("media:")
        ) {
          const blob = await getMediaBlob(matched.thumbnailUrl).catch(() => null);
          if (blob) {
            compactThumb = await blobToCompactDataUrl(blob);
          }
        }
        courseSnapshot = {
          id: Number.isSafeInteger(numericId) ? numericId : 100000,
          ownerId: matched.ownerId ?? params.fallbackMeta?.ownerId,
          ownerEmail: matched.ownerEmail ?? params.fallbackMeta?.ownerEmail,
          title: matched.title || params.fallbackMeta?.title || "Khóa học",
          category:
            CATEGORY_MAP[matched.category || ""] ??
            params.fallbackMeta?.category ??
            "Lập trình",
          customCategory: matched.category,
          instructor:
            matched.instructor ||
            params.fallbackMeta?.instructor ||
            "Giảng viên Udemy",
          priceAmount:
            Number(matched.price ?? params.fallbackMeta?.priceAmount) || 0,
          oldPriceAmount:
            matched.originalPrice !== undefined
              ? Number(matched.originalPrice)
              : undefined,
          description: matched.description || matched.subtitle || undefined,
          badge: "Đã ngừng bán",
          level: matched.level,
        };
      }
    } catch {
      // Bỏ qua lỗi đọc snapshot localStorage
    }
  }

  if (!courseSnapshot && params.fallbackMeta) {
    courseSnapshot = {
      id: Number.isSafeInteger(numericId) ? numericId : 0,
      ownerId: params.fallbackMeta.ownerId,
      ownerEmail: params.fallbackMeta.ownerEmail,
      title: params.fallbackMeta.title || `Khóa học #${idStr}`,
      category:
        CATEGORY_MAP[params.fallbackMeta.category || ""] ??
        params.fallbackMeta.category ??
        "Lập trình",
      customCategory: params.fallbackMeta.category,
      instructor: params.fallbackMeta.instructor || "Giảng viên Udemy",
      priceAmount: params.fallbackMeta.priceAmount ?? 0,
      badge: "Đã ngừng bán",
    };
  }

  let softDeletedOnly = false;
  if (params.source === "backend") {
    try {
      await deleteCourseApi(idStr);
    } catch (err) {
      if (
        err instanceof ApiRequestError &&
        (err.status === 401 || err.status === 403)
      ) {
        throw err;
      }
      softDeletedOnly = true;
    }
  }

  await syncCourseMetaToServer(idStr, {
    sections: sections.length > 0 ? sections : undefined,
    lessonsBySection: lessonsBySection.size > 0 ? lessonsBySection : undefined,
    extraDetails,
    thumbnailDataUrl: compactThumb || undefined,
    courseSnapshot,
    isDeleted: true,
    deletedAt: new Date().toISOString(),
  });

  markCourseDeletedLocally(idStr);

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(INSTRUCTOR_COURSES_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const next = parsed.filter(
            (item) =>
              !(
                item &&
                typeof item === "object" &&
                "id" in item &&
                String((item as { id?: unknown }).id) === idStr
              ),
          );
          window.localStorage.setItem(
            INSTRUCTOR_COURSES_KEY,
            JSON.stringify(next),
          );
        }
      }
    } catch {
      // Bỏ qua lỗi xóa localStorage
    }
    window.dispatchEvent(new Event(INSTRUCTOR_COURSES_EVENT));
  }

  return { softDeletedOnly };
}
