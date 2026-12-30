import {
  API_URL,
  ApiRequestError,
  apiRequest,
  resolveRuntimeApiBaseUrl,
} from "./api";

export type BackendReviewUser = {
  maNguoiDung: number;
  hoTen: string;
  anhDaiDien: string | null;
};

export type BackendCourseReview = {
  maDanhGia: number;
  maKhoaHoc: number;
  maNguoiDung: number;
  soSao: number;
  binhLuan: string | null;
  trangThai: "HienThi" | "An" | string;
  createdAt: string;
  updatedAt: string;
  nguoiDung?: BackendReviewUser;
};

export type CreateCourseReviewPayload = {
  soSao: number;
  binhLuan?: string;
};

export type UpdateCourseReviewPayload = {
  soSao?: number;
  binhLuan?: string;
};

function extractErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "message" in data) {
    const message = (data as { message?: unknown }).message;
    if (Array.isArray(message)) {
      const joined = message
        .filter((item): item is string => typeof item === "string")
        .join("; ");
      if (joined) return joined;
    }
    if (typeof message === "string" && message) {
      return message;
    }
  }
  return fallback;
}

/**
 * GET /courses/:id/reviews (Public - không gửi Bearer token)
 */
export async function getCourseReviewsApi(
  courseId: number | string,
): Promise<BackendCourseReview[]> {
  const response = await fetch(
    `${resolveRuntimeApiBaseUrl(API_URL)}/courses/${encodeURIComponent(String(courseId))}/reviews`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    },
  );

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiRequestError(
      extractErrorMessage(data, "Không thể tải danh sách đánh giá."),
      response.status,
      data,
    );
  }

  if (Array.isArray(data)) {
    return data as BackendCourseReview[];
  }
  if (
    data &&
    typeof data === "object" &&
    Array.isArray((data as { items?: unknown }).items)
  ) {
    return (data as { items: BackendCourseReview[] }).items;
  }
  return [];
}

/**
 * POST /courses/:id/reviews (JWT + HocVien đã đăng ký khóa học)
 */
export async function createCourseReviewApi(
  courseId: number | string,
  payload: CreateCourseReviewPayload,
): Promise<BackendCourseReview> {
  const body: CreateCourseReviewPayload = {
    soSao: Math.min(5, Math.max(1, Math.round(payload.soSao))),
  };
  if (payload.binhLuan !== undefined && payload.binhLuan.trim()) {
    body.binhLuan = payload.binhLuan.trim().slice(0, 1000);
  }

  return apiRequest<BackendCourseReview>(
    `/courses/${encodeURIComponent(String(courseId))}/reviews`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
}

/**
 * PATCH /reviews/:id (JWT + HocVien chủ sở hữu)
 */
export async function updateReviewApi(
  reviewId: number | string,
  payload: UpdateCourseReviewPayload,
): Promise<BackendCourseReview> {
  const body: UpdateCourseReviewPayload = {};
  if (typeof payload.soSao === "number" && Number.isFinite(payload.soSao)) {
    body.soSao = Math.min(5, Math.max(1, Math.round(payload.soSao)));
  }
  if (payload.binhLuan !== undefined) {
    body.binhLuan = payload.binhLuan.trim().slice(0, 1000);
  }

  return apiRequest<BackendCourseReview>(
    `/reviews/${encodeURIComponent(String(reviewId))}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
  );
}

/**
 * DELETE /reviews/:id (JWT + HocVien chủ sở hữu)
 */
export async function deleteReviewApi(
  reviewId: number | string,
): Promise<void> {
  await apiRequest<unknown>(
    `/reviews/${encodeURIComponent(String(reviewId))}`,
    {
      method: "DELETE",
    },
  );
}

/**
 * DELETE /admin/reviews/:id (JWT + Admin)
 */
export async function adminDeleteReviewApi(
  reviewId: number | string,
): Promise<void> {
  await apiRequest<unknown>(
    `/admin/reviews/${encodeURIComponent(String(reviewId))}`,
    {
      method: "DELETE",
    },
  );
}
