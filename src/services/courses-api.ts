import {
  API_URL,
  ApiRequestError,
  apiRequest,
  resolveRuntimeApiBaseUrl,
} from "./api";

export type CourseSearchParams = {
  keyword?: string;
  maDanhMuc?: number;
  trinhDo?: string;
  page?: number;
  limit?: number;
};

export type BackendCourseListItem = {
  id: number;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  price: number;
  instructor: {
    id: number;
    fullName: string;
  };
};

export type BackendCourseListResponse = {
  items: BackendCourseListItem[];
  total: number;
  page: number;
  limit: number;
};

export type BackendCourseDetail = {
  maKhoaHoc: number;
  tenKhoaHoc: string;
  duongDan: string;
  maDanhMuc: number;
  maGiangVien: number;
  moTaNgan: string | null;
  moTaChiTiet: string | null;
  anhBia: string | null;
  giaGoc: string | number;
  giaKhuyenMai: string | number | null;
  trinhDo: string | null;
  trangThai: "BanNhap" | "ChoDuyet" | "DaDuyet" | "TuChoi" | string;
  lyDoTuChoi: string | null;
  ngayXuatBan: string | null;
  ngayTao?: string;
  createdAt?: string;
  updatedAt?: string;
  danhMuc?: {
    maDanhMuc: number;
    tenDanhMuc: string;
    duongDan?: string;
  };
  giangVien?: {
    maNguoiDung: number;
    hoTen: string;
    email?: string;
    anhDaiDien?: string | null;
    gioiThieu?: string | null;
  };
};

export type CreateCoursePayload = {
  tenKhoaHoc: string;
  maDanhMuc: number;
  duongDan: string;
  moTaNgan?: string;
  moTaChiTiet?: string;
  anhBia?: string;
  giaGoc?: number;
  giaKhuyenMai?: number;
  trinhDo?: string;
};

export type UpdateCoursePayload = Partial<CreateCoursePayload>;

export async function searchPublicCourses(
  filters: CourseSearchParams = {},
): Promise<BackendCourseListResponse> {
  const page = filters.page && filters.page > 0 ? Math.floor(filters.page) : 1;
  const limit =
    filters.limit && filters.limit > 0 ? Math.floor(filters.limit) : 12;

  const queryParts: string[] = [];
  if (filters.keyword?.trim()) {
    queryParts.push(`keyword=${encodeURIComponent(filters.keyword.trim())}`);
  }
  if (
    typeof filters.maDanhMuc === "number" &&
    Number.isFinite(filters.maDanhMuc) &&
    filters.maDanhMuc > 0
  ) {
    queryParts.push(`maDanhMuc=${encodeURIComponent(String(filters.maDanhMuc))}`);
  }
  if (filters.trinhDo?.trim()) {
    queryParts.push(`trinhDo=${encodeURIComponent(filters.trinhDo.trim())}`);
  }
  queryParts.push(`page=${encodeURIComponent(String(page))}`);
  queryParts.push(`limit=${encodeURIComponent(String(limit))}`);

  const response = await fetch(
    `${resolveRuntimeApiBaseUrl(API_URL)}/courses?${queryParts.join("&")}`,
    {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  });

  let result: unknown = null;
  try {
    result = await response.json();
  } catch {
    result = null;
  }

  if (!response.ok) {
    const rawMsg =
      result && typeof result === "object" && "message" in result
        ? (result as { message?: unknown }).message
        : undefined;
    const msg = Array.isArray(rawMsg)
      ? rawMsg.filter((m): m is string => typeof m === "string").join("; ")
      : typeof rawMsg === "string" && rawMsg
        ? rawMsg
        : "Không thể tải danh sách khóa học.";
    throw new ApiRequestError(msg, response.status, result);
  }

  if (Array.isArray(result)) {
    return {
      items: result as BackendCourseListItem[],
      total: result.length,
      page,
      limit,
    };
  }

  const typed = result as Partial<BackendCourseListResponse> | null;
  return {
    items: Array.isArray(typed?.items) ? typed.items : [],
    total: typeof typed?.total === "number" ? typed.total : 0,
    page: typeof typed?.page === "number" ? typed.page : page,
    limit: typeof typed?.limit === "number" ? typed.limit : limit,
  };
}

export async function getPublicCourses(
  page = 1,
  limit = 12,
): Promise<BackendCourseListResponse> {
  return searchPublicCourses({ page, limit });
}

export async function getMyCourses(): Promise<BackendCourseDetail[]> {
  const result = await apiRequest<
    BackendCourseDetail[] | { items?: BackendCourseDetail[] }
  >("/courses/my", {
    method: "GET",
    cache: "no-store",
  });
  if (Array.isArray(result)) {
    return result;
  }
  return Array.isArray(result?.items) ? result.items : [];
}

export async function getCourseById(
  id: number | string,
): Promise<BackendCourseDetail> {
  return apiRequest<BackendCourseDetail>(
    `/courses/${encodeURIComponent(String(id))}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function createCourseApi(
  payload: CreateCoursePayload,
): Promise<BackendCourseDetail> {
  const body: CreateCoursePayload = {
    tenKhoaHoc: payload.tenKhoaHoc.trim(),
    maDanhMuc: payload.maDanhMuc,
    duongDan: payload.duongDan.trim(),
  };
  if (payload.moTaNgan?.trim()) body.moTaNgan = payload.moTaNgan.trim();
  if (payload.moTaChiTiet?.trim()) body.moTaChiTiet = payload.moTaChiTiet.trim();
  if (payload.anhBia?.trim()) body.anhBia = payload.anhBia.trim();
  if (typeof payload.giaGoc === "number" && Number.isFinite(payload.giaGoc)) {
    body.giaGoc = Math.max(0, payload.giaGoc);
  }
  if (
    typeof payload.giaKhuyenMai === "number" &&
    Number.isFinite(payload.giaKhuyenMai)
  ) {
    body.giaKhuyenMai = Math.max(0, payload.giaKhuyenMai);
  }
  if (payload.trinhDo?.trim()) body.trinhDo = payload.trinhDo.trim();

  return apiRequest<BackendCourseDetail>("/courses", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateCourseApi(
  id: number | string,
  payload: UpdateCoursePayload,
): Promise<BackendCourseDetail> {
  const body: UpdateCoursePayload = {};
  if (payload.tenKhoaHoc !== undefined && payload.tenKhoaHoc.trim()) {
    body.tenKhoaHoc = payload.tenKhoaHoc.trim();
  }
  if (payload.maDanhMuc !== undefined) body.maDanhMuc = payload.maDanhMuc;
  if (payload.duongDan !== undefined && payload.duongDan.trim()) {
    body.duongDan = payload.duongDan.trim();
  }
  if (payload.moTaNgan !== undefined && payload.moTaNgan.trim()) {
    body.moTaNgan = payload.moTaNgan.trim();
  }
  if (payload.moTaChiTiet !== undefined && payload.moTaChiTiet.trim()) {
    body.moTaChiTiet = payload.moTaChiTiet.trim();
  }
  if (payload.anhBia !== undefined && payload.anhBia.trim()) {
    body.anhBia = payload.anhBia.trim();
  }
  if (typeof payload.giaGoc === "number" && Number.isFinite(payload.giaGoc)) {
    body.giaGoc = Math.max(0, payload.giaGoc);
  }
  if (
    typeof payload.giaKhuyenMai === "number" &&
    Number.isFinite(payload.giaKhuyenMai)
  ) {
    body.giaKhuyenMai = Math.max(0, payload.giaKhuyenMai);
  }
  if (payload.trinhDo !== undefined && payload.trinhDo.trim()) {
    body.trinhDo = payload.trinhDo.trim();
  }

  return apiRequest<BackendCourseDetail>(
    `/courses/${encodeURIComponent(String(id))}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
  );
}

export async function deleteCourseApi(id: number | string): Promise<void> {
  await apiRequest<unknown>(`/courses/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
}

export async function submitCourseApi(
  id: number | string,
): Promise<BackendCourseDetail> {
  return apiRequest<BackendCourseDetail>(
    `/courses/${encodeURIComponent(String(id))}/submit`,
    {
      method: "POST",
    },
  );
}
