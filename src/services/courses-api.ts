import { apiRequest } from "./api";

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

export async function getPublicCourses(
  page = 1,
  limit = 12,
): Promise<BackendCourseListResponse> {
  const result = await apiRequest<BackendCourseListResponse | BackendCourseListItem[]>(
    `/courses?page=${encodeURIComponent(String(page))}&limit=${encodeURIComponent(String(limit))}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
  if (Array.isArray(result)) {
    return {
      items: result,
      total: result.length,
      page,
      limit,
    };
  }
  return {
    items: Array.isArray(result?.items) ? result.items : [],
    total: typeof result?.total === "number" ? result.total : 0,
    page: typeof result?.page === "number" ? result.page : page,
    limit: typeof result?.limit === "number" ? result.limit : limit,
  };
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
