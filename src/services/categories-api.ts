import { apiRequest } from "./api";

export type BackendCategory = {
  maDanhMuc: number;
  tenDanhMuc: string;
  duongDan: string;
  moTa: string | null;
  ngayTao?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type CreateCategoryPayload = {
  tenDanhMuc: string;
  duongDan: string;
  moTa?: string;
};

export type UpdateCategoryPayload = {
  tenDanhMuc?: string;
  duongDan?: string;
  moTa?: string;
};

export async function getCategories(): Promise<BackendCategory[]> {
  const result = await apiRequest<BackendCategory[] | { items?: BackendCategory[] }>(
    "/categories",
    {
      method: "GET",
      cache: "no-store",
    },
  );
  if (Array.isArray(result)) {
    return result;
  }
  return Array.isArray(result?.items) ? result.items : [];
}

export async function getCategoryById(id: number | string): Promise<BackendCategory> {
  return apiRequest<BackendCategory>(
    `/categories/${encodeURIComponent(String(id))}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function createCategoryApi(
  payload: CreateCategoryPayload,
): Promise<BackendCategory> {
  const body: CreateCategoryPayload = {
    tenDanhMuc: payload.tenDanhMuc.trim(),
    duongDan: payload.duongDan.trim(),
  };
  if (payload.moTa?.trim()) {
    body.moTa = payload.moTa.trim();
  }

  return apiRequest<BackendCategory>("/categories", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateCategoryApi(
  id: number | string,
  payload: UpdateCategoryPayload,
): Promise<BackendCategory> {
  const body: UpdateCategoryPayload = {};
  if (payload.tenDanhMuc !== undefined) {
    body.tenDanhMuc = payload.tenDanhMuc.trim();
  }
  if (payload.duongDan !== undefined) {
    body.duongDan = payload.duongDan.trim();
  }
  if (payload.moTa !== undefined) {
    body.moTa = payload.moTa.trim();
  }

  return apiRequest<BackendCategory>(
    `/categories/${encodeURIComponent(String(id))}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
  );
}

export async function deleteCategoryApi(id: number | string): Promise<void> {
  await apiRequest<unknown>(`/categories/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
}
