import { apiRequest } from "./api";
import type { VideoStatus } from "./vod-api";

export type BackendSection = {
  maChuongHoc: number;
  maKhoaHoc: number;
  tenChuong: string;
  thuTu: number;
  createdAt?: string;
  updatedAt?: string;
};

export type BackendLessonType = "Video" | "TaiLieu" | "VanBan";

export type BackendLesson = {
  maBaiHoc: number;
  maChuongHoc: number;
  tenBaiHoc: string;
  loaiBaiHoc: BackendLessonType;
  thuTu: number;
  duongDanNoiDung: string | null;
  noiDungVanBan: string | null;
  thoiLuongGiay: number | null;
  laBaiHocXemThu: boolean;
  batBuocHoanThanh: boolean;
  duongDanHLS?: string | null;
  khoaVideoGoc?: string | null;
  trangThaiVideo?: VideoStatus | null;
  createdAt?: string;
  updatedAt?: string;
};

export type CreateLessonPayload = {
  tenBaiHoc: string;
  loaiBaiHoc: BackendLessonType;
  thuTu: number;
  duongDanNoiDung?: string;
  noiDungVanBan?: string;
  thoiLuongGiay?: number;
  laBaiHocXemThu?: boolean;
  batBuocHoanThanh?: boolean;
};

export type UpdateLessonPayload = Partial<CreateLessonPayload>;

function unwrapArray<T>(raw: T[] | { items?: T[] } | T | null | undefined): T[] {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (raw && typeof raw === "object" && "items" in raw && Array.isArray(raw.items)) {
    return raw.items;
  }
  return [];
}

export async function getCourseSections(
  courseId: number | string,
): Promise<BackendSection[]> {
  const result = await apiRequest<BackendSection[] | { items?: BackendSection[] }>(
    `/courses/${encodeURIComponent(String(courseId))}/sections`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
  return unwrapArray(result).sort((a, b) => a.thuTu - b.thuTu);
}

export async function createCourseSection(
  courseId: number | string,
  payload: { tenChuong: string; thuTu: number },
): Promise<BackendSection> {
  return apiRequest<BackendSection>(
    `/courses/${encodeURIComponent(String(courseId))}/sections`,
    {
      method: "POST",
      body: JSON.stringify({
        tenChuong: payload.tenChuong.trim(),
        thuTu: Math.max(1, Math.floor(payload.thuTu)),
      }),
    },
  );
}

export async function updateSectionApi(
  sectionId: number | string,
  payload: { tenChuong?: string; thuTu?: number },
): Promise<BackendSection> {
  const body: { tenChuong?: string; thuTu?: number } = {};
  if (payload.tenChuong !== undefined) body.tenChuong = payload.tenChuong.trim();
  if (payload.thuTu !== undefined) body.thuTu = Math.max(1, Math.floor(payload.thuTu));

  return apiRequest<BackendSection>(
    `/sections/${encodeURIComponent(String(sectionId))}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
  );
}

export async function deleteSectionApi(sectionId: number | string): Promise<void> {
  await apiRequest<unknown>(
    `/sections/${encodeURIComponent(String(sectionId))}`,
    {
      method: "DELETE",
    },
  );
}

export async function reorderCourseSections(
  courseId: number | string,
  sectionIds: number[],
): Promise<BackendSection[]> {
  const result = await apiRequest<BackendSection[] | { items?: BackendSection[] }>(
    `/courses/${encodeURIComponent(String(courseId))}/sections/reorder`,
    {
      method: "PATCH",
      body: JSON.stringify({ sectionIds }),
    },
  );
  return unwrapArray(result).sort((a, b) => a.thuTu - b.thuTu);
}

export async function getSectionLessons(
  sectionId: number | string,
): Promise<BackendLesson[]> {
  const result = await apiRequest<BackendLesson[] | { items?: BackendLesson[] }>(
    `/sections/${encodeURIComponent(String(sectionId))}/lessons`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
  return unwrapArray(result).sort((a, b) => a.thuTu - b.thuTu);
}

export async function getLessonById(
  lessonId: number | string,
): Promise<BackendLesson> {
  return apiRequest<BackendLesson>(
    `/lessons/${encodeURIComponent(String(lessonId))}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function createSectionLesson(
  sectionId: number | string,
  payload: CreateLessonPayload,
): Promise<BackendLesson> {
  const body: CreateLessonPayload = {
    tenBaiHoc: payload.tenBaiHoc.trim(),
    loaiBaiHoc: payload.loaiBaiHoc,
    thuTu: Math.max(1, Math.floor(payload.thuTu)),
  };
  if (payload.duongDanNoiDung !== undefined) {
    body.duongDanNoiDung = payload.duongDanNoiDung.trim();
  }
  if (payload.noiDungVanBan !== undefined) {
    body.noiDungVanBan = payload.noiDungVanBan.trim();
  }
  if (typeof payload.thoiLuongGiay === "number" && payload.thoiLuongGiay >= 0) {
    body.thoiLuongGiay = Math.floor(payload.thoiLuongGiay);
  }
  if (payload.laBaiHocXemThu !== undefined) {
    body.laBaiHocXemThu = payload.laBaiHocXemThu;
  }
  if (payload.batBuocHoanThanh !== undefined) {
    body.batBuocHoanThanh = payload.batBuocHoanThanh;
  }

  return apiRequest<BackendLesson>(
    `/sections/${encodeURIComponent(String(sectionId))}/lessons`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
}

export async function updateLessonApi(
  lessonId: number | string,
  payload: UpdateLessonPayload,
): Promise<BackendLesson> {
  const body: UpdateLessonPayload = {};
  if (payload.tenBaiHoc !== undefined) body.tenBaiHoc = payload.tenBaiHoc.trim();
  if (payload.loaiBaiHoc !== undefined) body.loaiBaiHoc = payload.loaiBaiHoc;
  if (payload.thuTu !== undefined) body.thuTu = Math.max(1, Math.floor(payload.thuTu));
  if (payload.duongDanNoiDung !== undefined) {
    body.duongDanNoiDung = payload.duongDanNoiDung.trim();
  }
  if (payload.noiDungVanBan !== undefined) {
    body.noiDungVanBan = payload.noiDungVanBan.trim();
  }
  if (typeof payload.thoiLuongGiay === "number" && payload.thoiLuongGiay >= 0) {
    body.thoiLuongGiay = Math.floor(payload.thoiLuongGiay);
  }
  if (payload.laBaiHocXemThu !== undefined) {
    body.laBaiHocXemThu = payload.laBaiHocXemThu;
  }
  if (payload.batBuocHoanThanh !== undefined) {
    body.batBuocHoanThanh = payload.batBuocHoanThanh;
  }

  return apiRequest<BackendLesson>(
    `/lessons/${encodeURIComponent(String(lessonId))}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
  );
}

export async function deleteLessonApi(lessonId: number | string): Promise<void> {
  await apiRequest<unknown>(
    `/lessons/${encodeURIComponent(String(lessonId))}`,
    {
      method: "DELETE",
    },
  );
}

export async function reorderSectionLessons(
  sectionId: number | string,
  lessonIds: number[],
): Promise<BackendLesson[]> {
  const result = await apiRequest<BackendLesson[] | { items?: BackendLesson[] }>(
    `/sections/${encodeURIComponent(String(sectionId))}/lessons/reorder`,
    {
      method: "PATCH",
      body: JSON.stringify({ lessonIds }),
    },
  );
  return unwrapArray(result).sort((a, b) => a.thuTu - b.thuTu);
}
