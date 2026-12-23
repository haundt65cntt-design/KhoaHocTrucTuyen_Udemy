import { apiRequest } from "./api";

export type BackendCartItem = {
  maChiTietGioHang?: number;
  maKhoaHoc: number;
  tenKhoaHoc?: string;
  duongDan?: string;
  anhBia?: string | null;
  giaGoc?: number;
  giaKhuyenMai?: number | null;
  giaHienTai?: number;
  giangVien?: string;
};

export type BackendCartResponse = {
  items: BackendCartItem[];
  quantity: number;
  tongTienGoc: number;
  tongTienTamTinh: number;
  giamGiaKhoaHoc: number;
  soTienGiamCoupon: number;
  tongThanhToan: number;
  coupon: {
    maCode?: string;
    loaiGiamGia?: string;
    giaTriGiam?: number;
    soTienGiam?: number;
  } | null;
};

export type CartValidateResponse = BackendCartResponse & {
  hopLe: boolean;
  lyDoKhongHopLe: string[];
};

export type AvailableCoupon = {
  maGiamGia?: number;
  maCode: string;
  moTa?: string | null;
  loaiGiamGia: "PhanTram" | "TienMat" | string;
  giaTriGiam: number;
  giamToiDa?: number | null;
  donHangToiThieu?: number | null;
  ngayBatDau?: string;
  ngayKetThuc?: string;
};

export type CouponValidateResponse = {
  hopLe?: boolean;
  valid?: boolean;
  maCode?: string;
  loaiGiamGia?: string;
  giaTriGiam?: number;
  tongTienTamTinh?: number;
  soTienGiam?: number;
  discountAmount?: number;
  tongThanhToan?: number;
  finalAmount?: number;
  message?: string;
  coupon?: {
    maCode?: string;
    loaiGiamGia?: string;
    giaTriGiam?: number;
  };
};

export type BackendOrderItem = {
  maChiTietDonHang?: number;
  maDonHang?: number;
  maKhoaHoc: number;
  maGiangVien?: number;
  tenKhoaHocTaiThoiDiemMua?: string;
  giaGoc?: number;
  soTienGiam?: number;
  thanhTien?: number;
};

export type BackendPaymentRecord = {
  maThanhToan?: number;
  maDonHang?: number;
  congThanhToan?: string;
  maGiaoDich: string;
  maThamChieuNhaCungCap?: string | null;
  soTien?: number;
  donViTienTe?: string;
  trangThai: "ChoThanhToan" | "ThanhCong" | "ThatBai" | "HoanTien" | string;
  ngayThanhToan?: string | null;
  ngayTao?: string;
};

export type BackendOrder = {
  maDonHang: number;
  maNguoiDung?: number;
  maGiamGia?: number | null;
  maDonHangCode: string;
  tongTienGoc: number;
  soTienGiam: number;
  tongThanhToan: number;
  trangThai: "ChoThanhToan" | "DaThanhToan" | "DaHuy" | "HoanTien" | string;
  ngayTao?: string;
  nguoiDung?: {
    maNguoiDung?: number;
    hoTen?: string;
    email?: string;
  };
  chiTietDonHang?: BackendOrderItem[];
  thanhToan?: BackendPaymentRecord[];
};

export type CreateVnpayPaymentResponse = {
  paymentUrl?: string;
  urlThanhToan?: string;
  maGiaoDich?: string;
  maDonHang?: number;
  maDonHangCode?: string;
  soTien?: number;
  message?: string;
};

export type PaymentStatusResponse = {
  maGiaoDich?: string;
  congThanhToan?: string;
  soTien?: number;
  trangThaiThanhToan?: string;
  trangThai?: string;
  trangThaiDonHang?: string;
  ngayThanhToan?: string | null;
  maThamChieuNhaCungCap?: string | null;
  message?: string;
  thanhToan?: BackendPaymentRecord;
  donHang?: BackendOrder;
};

export type MockIpnResponse = {
  success?: boolean;
  message?: string;
  maGiaoDich?: string;
  trangThaiThanhToan?: string;
  trangThaiDonHang?: string;
};

export type PaginatedResponse<T> = {
  items: T[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

// 1. Giỏ hàng (Cart)
export async function getBackendCartApi(
  maCode?: string,
): Promise<BackendCartResponse> {
  const qs = maCode?.trim()
    ? `?maCode=${encodeURIComponent(maCode.trim())}`
    : "";
  return apiRequest<BackendCartResponse>(`/cart${qs}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function addCartItemApi(maKhoaHoc: number): Promise<unknown> {
  return apiRequest<unknown>("/cart/items", {
    method: "POST",
    body: JSON.stringify({ maKhoaHoc }),
  });
}

export async function removeCartCourseApi(maKhoaHoc: number): Promise<unknown> {
  return apiRequest<unknown>(
    `/cart/courses/${encodeURIComponent(String(maKhoaHoc))}`,
    {
      method: "DELETE",
    },
  );
}

export async function clearBackendCartApi(): Promise<unknown> {
  return apiRequest<unknown>("/cart", {
    method: "DELETE",
  });
}

export async function validateBackendCartApi(
  maCode?: string,
): Promise<CartValidateResponse> {
  return apiRequest<CartValidateResponse>("/cart/validate", {
    method: "POST",
    body: JSON.stringify(maCode?.trim() ? { maCode: maCode.trim() } : {}),
  });
}

// 2. Mã giảm giá (Coupons)
export async function getAvailableCouponsApi(): Promise<AvailableCoupon[]> {
  const res = await apiRequest<AvailableCoupon[] | { items?: AvailableCoupon[] }>(
    "/coupons/available",
    {
      method: "GET",
      cache: "no-store",
    },
  );
  if (Array.isArray(res)) {
    return res;
  }
  return Array.isArray(res?.items) ? res.items : [];
}

export async function validateCouponApi(input: {
  maCode: string;
  maKhoaHocIds: number[];
}): Promise<CouponValidateResponse> {
  return apiRequest<CouponValidateResponse>("/coupons/validate", {
    method: "POST",
    body: JSON.stringify({
      maCode: input.maCode.trim(),
      maKhoaHocIds: input.maKhoaHocIds,
    }),
  });
}

// 3. Đơn hàng (Orders)
export async function createOrderApi(input: {
  maKhoaHocIds?: number[];
  maCode?: string;
}): Promise<BackendOrder> {
  const body: { maKhoaHocIds?: number[]; maCode?: string } = {};
  if (input.maKhoaHocIds && input.maKhoaHocIds.length > 0) {
    body.maKhoaHocIds = input.maKhoaHocIds;
  }
  if (input.maCode?.trim()) {
    body.maCode = input.maCode.trim();
  }

  return apiRequest<BackendOrder>("/orders", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getMyOrdersApi(
  page = 1,
  limit = 10,
  trangThai = "",
  search = "",
): Promise<PaginatedResponse<BackendOrder>> {
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (trangThai.trim()) qs.set("trangThai", trangThai.trim());
  if (search.trim()) qs.set("search", search.trim());
  return apiRequest<PaginatedResponse<BackendOrder>>(
    `/orders?${qs.toString()}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function getOrderByIdApi(
  id: number | string,
): Promise<BackendOrder> {
  return apiRequest<BackendOrder>(`/orders/${encodeURIComponent(String(id))}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function getOrderByCodeApi(code: string): Promise<BackendOrder> {
  return apiRequest<BackendOrder>(
    `/orders/code/${encodeURIComponent(code.trim())}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function cancelOrderApi(
  id: number | string,
): Promise<BackendOrder> {
  return apiRequest<BackendOrder>(
    `/orders/${encodeURIComponent(String(id))}/cancel`,
    {
      method: "PATCH",
    },
  );
}

// 4. Thanh toán VNPay & Lịch sử giao dịch
export async function createVnpayPaymentApi(input: {
  maDonHangCode?: string;
  maDonHang?: number;
  bankCode?: string;
  locale?: "vn" | "en";
}): Promise<CreateVnpayPaymentResponse> {
  const body: {
    maDonHangCode?: string;
    maDonHang?: number;
    bankCode?: string;
    locale?: "vn" | "en";
  } = {
    locale: input.locale ?? "vn",
  };
  if (input.maDonHangCode?.trim()) {
    body.maDonHangCode = input.maDonHangCode.trim();
  }
  if (typeof input.maDonHang === "number" && Number.isFinite(input.maDonHang)) {
    body.maDonHang = input.maDonHang;
  }
  if (input.bankCode?.trim()) {
    body.bankCode = input.bankCode.trim();
  }

  return apiRequest<CreateVnpayPaymentResponse>("/payments/vnpay/create", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getPaymentStatusApi(
  maGiaoDich: string,
): Promise<PaymentStatusResponse> {
  return apiRequest<PaymentStatusResponse>(
    `/payments/status/${encodeURIComponent(maGiaoDich.trim())}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function mockVnpayIpnApi(input: {
  maGiaoDich: string;
  success: boolean;
}): Promise<MockIpnResponse> {
  return apiRequest<MockIpnResponse>("/payments/vnpay/mock-ipn", {
    method: "POST",
    body: JSON.stringify({
      maGiaoDich: input.maGiaoDich.trim(),
      success: input.success,
    }),
  });
}

export async function getPaymentHistoryApi(
  page = 1,
  limit = 10,
  trangThai = "",
  congThanhToan = "",
  search = "",
): Promise<PaginatedResponse<BackendPaymentRecord>> {
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (trangThai.trim()) qs.set("trangThai", trangThai.trim());
  if (congThanhToan.trim()) qs.set("congThanhToan", congThanhToan.trim());
  if (search.trim()) qs.set("search", search.trim());
  return apiRequest<PaginatedResponse<BackendPaymentRecord>>(
    `/payments/history?${qs.toString()}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

// 5. Quản lý đơn hàng Admin
export async function getAdminOrdersApi(
  page = 1,
  limit = 50,
  trangThai = "",
  search = "",
): Promise<PaginatedResponse<BackendOrder>> {
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (trangThai.trim()) qs.set("trangThai", trangThai.trim());
  if (search.trim()) qs.set("search", search.trim());
  return apiRequest<PaginatedResponse<BackendOrder>>(
    `/admin/orders?${qs.toString()}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function getAdminOrderByIdApi(
  id: number | string,
): Promise<BackendOrder> {
  return apiRequest<BackendOrder>(
    `/admin/orders/${encodeURIComponent(String(id))}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

// 6. Hoàn tiền (Refunds)
export type BackendRefundRecord = {
  maYeuCau?: number;
  maYeuCauHoanTien?: number;
  maHoanTien?: number;
  id?: number;
  maDonHang: number;
  maNguoiDung?: number;
  lyDo: string;
  soTienHoan?: number;
  trangThai:
    | "ChoDuyet"
    | "DaChapNhan"
    | "ThanhCong"
    | "TuChoi"
    | "DaTuChoi"
    | string;
  ghiChuQuanTri?: string | null;
  ngayTao?: string;
  ngayYeuCau?: string;
  ngayXuLy?: string | null;
  nguoiDung?: {
    maNguoiDung?: number;
    hoTen?: string;
    email?: string;
  };
  donHang?: BackendOrder;
};

export async function createRefundRequestApi(input: {
  maDonHang: number;
  lyDo: string;
}): Promise<BackendRefundRecord> {
  return apiRequest<BackendRefundRecord>("/refunds", {
    method: "POST",
    body: JSON.stringify({
      maDonHang: input.maDonHang,
      lyDo: input.lyDo.trim(),
    }),
  });
}

export async function getMyRefundsApi(
  page = 1,
  limit = 50,
  trangThai = "",
): Promise<PaginatedResponse<BackendRefundRecord>> {
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (trangThai.trim()) qs.set("trangThai", trangThai.trim());
  return apiRequest<PaginatedResponse<BackendRefundRecord>>(
    `/refunds?${qs.toString()}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function getAdminRefundsApi(
  page = 1,
  limit = 50,
  trangThai = "",
): Promise<PaginatedResponse<BackendRefundRecord>> {
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (trangThai.trim()) qs.set("trangThai", trangThai.trim());
  return apiRequest<PaginatedResponse<BackendRefundRecord>>(
    `/admin/refunds?${qs.toString()}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function processAdminRefundApi(
  id: number | string,
  input: {
    hanhDong: "CHAP_NHAN" | "TU_CHOI";
    ghiChuQuanTri?: string;
    soTienHoan?: number;
  },
): Promise<BackendRefundRecord> {
  const body: {
    hanhDong: "CHAP_NHAN" | "TU_CHOI";
    ghiChuQuanTri?: string;
    soTienHoan?: number;
  } = {
    hanhDong: input.hanhDong,
  };
  if (input.ghiChuQuanTri?.trim()) {
    body.ghiChuQuanTri = input.ghiChuQuanTri.trim();
  }
  if (
    typeof input.soTienHoan === "number" &&
    Number.isFinite(input.soTienHoan) &&
    input.soTienHoan >= 0
  ) {
    body.soTienHoan = input.soTienHoan;
  }
  return apiRequest<BackendRefundRecord>(
    `/admin/refunds/${encodeURIComponent(String(id))}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
  );
}

// 7. Quản lý mã giảm giá Admin (Coupons)
export type BackendAdminCoupon = {
  maGiamGia: number;
  maCode: string;
  loaiGiamGia: "PhanTram" | "TienMat" | string;
  giaTriGiam: number;
  giamToiDa?: number | null;
  donHangToiThieu?: number | null;
  soLuongSuDung?: number | null;
  soLanDaSuDung?: number | null;
  ngayBatDau: string;
  ngayKetThuc: string;
  dangHoatDong: boolean;
};

export type AdminCouponPayload = {
  maCode: string;
  loaiGiamGia: "PhanTram" | "TienMat";
  giaTriGiam: number;
  giamToiDa?: number | null;
  donHangToiThieu?: number;
  soLuongSuDung?: number | null;
  ngayBatDau: string;
  ngayKetThuc: string;
  dangHoatDong?: boolean;
};

export async function getAdminCouponsApi(
  page = 1,
  limit = 50,
  search = "",
  dangHoatDong?: boolean,
): Promise<PaginatedResponse<BackendAdminCoupon>> {
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) qs.set("search", search.trim());
  if (typeof dangHoatDong === "boolean") {
    qs.set("dangHoatDong", String(dangHoatDong));
  }
  return apiRequest<PaginatedResponse<BackendAdminCoupon>>(
    `/admin/coupons?${qs.toString()}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function createAdminCouponApi(
  payload: AdminCouponPayload,
): Promise<BackendAdminCoupon> {
  return apiRequest<BackendAdminCoupon>("/admin/coupons", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCouponApi(
  id: number | string,
  payload: Partial<AdminCouponPayload>,
): Promise<BackendAdminCoupon> {
  return apiRequest<BackendAdminCoupon>(
    `/admin/coupons/${encodeURIComponent(String(id))}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteAdminCouponApi(id: number | string): Promise<void> {
  await apiRequest<unknown>(
    `/admin/coupons/${encodeURIComponent(String(id))}`,
    {
      method: "DELETE",
    },
  );
}

// 8. Báo cáo doanh thu & giao dịch Admin
export type BackendRevenueReport = {
  tongQuan: {
    tongDoanhThuDonHang: number;
    tongTienGiamGia: number;
    tongDoanhThuThucThu: number;
    tongTienHoanTra: number;
    doanhThuRong: number;
    hoaHongNenTang: number;
    thuNhapGiangVien: number;
    soDonHangThanhCong: number;
    soDonHangDaHoanTien: number;
    tongSoDonHangCoThanhToan: number;
    tyLeHoaHongHienTai: number;
  };
  doanhThuTheoThoiGian: {
    thoiGian: string;
    soDonHang: number;
    doanhThuGoc: number;
    tienGiamGia: number;
    doanhThuThucThu: number;
  }[];
  doanhThuTheoKhoaHoc: {
    maKhoaHoc: number;
    tenKhoaHoc: string;
    anhBia: string | null;
    soLuotMua: number;
    doanhThuGoc: number;
    tienGiamGia: number;
    doanhThuThucThu: number;
  }[];
  doanhThuTheoGiangVien: {
    maGiangVien: number;
    hoTen: string;
    email: string;
    soKhoaHocBanRa: number;
    doanhThuThucThu: number;
    hoaHongNenTang: number;
    thuNhapThucNhan: number;
  }[];
};

export type BackendTransactionsReport = {
  tongSoGiaoDich: number;
  theoTrangThai: Record<
    string,
    {
      soLuong: number;
      tongTien: number;
    }
  >;
  theoCongThanhToan: Record<
    string,
    {
      soLuong: number;
      tongTien: number;
    }
  >;
};

export async function getAdminRevenueReportApi(params?: {
  tuNgay?: string;
  denNgay?: string;
  groupBy?: "day" | "month" | "year";
}): Promise<BackendRevenueReport> {
  const qs = new URLSearchParams({
    groupBy: params?.groupBy ?? "month",
  });
  if (params?.tuNgay) qs.set("tuNgay", params.tuNgay);
  if (params?.denNgay) qs.set("denNgay", params.denNgay);
  return apiRequest<BackendRevenueReport>(
    `/admin/reports/revenue?${qs.toString()}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export type AdminUsersSummaryResponse = {
  tongNguoiDung: number;
  tongHocVien: number;
  tongGiangVien: number;
  tongAdmin: number;
};

export async function getAdminUsersSummaryApi(): Promise<AdminUsersSummaryResponse> {
  return apiRequest<AdminUsersSummaryResponse>(
    "/admin/reports/users-summary",
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function getAdminTransactionsReportApi(params?: {
  tuNgay?: string;
  denNgay?: string;
}): Promise<BackendTransactionsReport> {
  const qs = new URLSearchParams();
  if (params?.tuNgay) qs.set("tuNgay", params.tuNgay);
  if (params?.denNgay) qs.set("denNgay", params.denNgay);
  const query = qs.toString();
  return apiRequest<BackendTransactionsReport>(
    `/admin/reports/transactions${query ? `?${query}` : ""}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}
