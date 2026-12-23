import { syncCachedAuthSession, type BackendUserRecord } from "../lib/auth-api";
import { apiRequest } from "./api";

export type BackendUserProfile = {
  maNguoiDung: number;
  hoTen: string;
  email: string;
  anhDaiDien: string | null;
  gioiThieu: string | null;
  trangThai: "HoatDong" | "NgungHoatDong" | "BiKhoa" | string;
  vaiTro: "HocVien" | "GiangVien" | "Admin" | string;
};

export type UpdateProfilePayload = {
  hoTen?: string;
  anhDaiDien?: string;
  gioiThieu?: string;
};

export type BecomeInstructorResponse = {
  message?: string;
  access_token?: string;
  user?: Partial<BackendUserProfile>;
};

export type PaginatedUsersResponse = {
  items: BackendUserRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export async function getUserProfile(): Promise<BackendUserProfile> {
  return apiRequest<BackendUserProfile>("/users/profile", {
    method: "GET",
    cache: "no-store",
  });
}

export async function updateUserProfile(
  payload: UpdateProfilePayload,
): Promise<BackendUserProfile> {
  const body: UpdateProfilePayload = {};
  if (payload.hoTen !== undefined) {
    body.hoTen = payload.hoTen.trim();
  }
  if (payload.anhDaiDien !== undefined) {
    body.anhDaiDien = payload.anhDaiDien.trim();
  }
  if (payload.gioiThieu !== undefined) {
    body.gioiThieu = payload.gioiThieu.trim();
  }

  const updated = await apiRequest<BackendUserProfile>("/users/profile", {
    method: "PUT",
    body: JSON.stringify(body),
  });

  syncCachedAuthSession({
    name: updated.hoTen ?? body.hoTen,
    role: updated.vaiTro,
  });

  return updated;
}

export async function becomeInstructor(): Promise<BecomeInstructorResponse> {
  const result = await apiRequest<BecomeInstructorResponse>(
    "/users/become-instructor",
    {
      method: "POST",
    },
  );

  syncCachedAuthSession(
    {
      name: result.user?.hoTen,
      role: result.user?.vaiTro ?? "GiangVien",
    },
    result.access_token,
  );

  return result;
}

export async function getAdminUsersPage(
  page = 1,
  limit = 10,
): Promise<PaginatedUsersResponse> {
  return apiRequest<PaginatedUsersResponse>(
    `/users?page=${encodeURIComponent(String(page))}&limit=${encodeURIComponent(String(limit))}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}
