import { courses as catalogCourses, type Course } from "./course-catalog";
import { translate } from "../i18n/messages";
import type {
  AdminCourseStatus,
  AdminOrderRecord,
  AdminOrderStatus,
  AdminPaymentGateway,
  AdminRefundStatus,
  AdminReviewRecord,
  AdminReviewStatus,
  AdminUserRole,
  AdminUserStatus,
} from "./admin-store";
import type { StudentStore } from "./student-store";

export type ChipColor =
  | "default"
  | "primary"
  | "secondary"
  | "error"
  | "info"
  | "success"
  | "warning";

export const USER_ROLE_META: Record<
  AdminUserRole,
  { label: string; color: ChipColor }
> = {
  Admin: { label: "Quản trị viên", color: "secondary" },
  GiangVien: { label: "Giảng viên", color: "primary" },
  HocVien: { label: "Học viên", color: "default" },
};

export const USER_STATUS_META: Record<
  AdminUserStatus,
  { label: string; color: ChipColor }
> = {
  HoatDong: { label: "Đang hoạt động", color: "success" },
  NgungHoatDong: { label: "Ngừng hoạt động", color: "warning" },
  BiKhoa: { label: "Đã bị khóa", color: "error" },
};

export const COURSE_STATUS_META: Record<
  AdminCourseStatus,
  { label: string; color: ChipColor }
> = {
  BanNhap: { label: "Bản nháp", color: "default" },
  ChoDuyet: { label: "Chờ duyệt", color: "warning" },
  DaDuyet: { label: "Đã duyệt", color: "success" },
  TuChoi: { label: "Từ chối", color: "error" },
  NgungBan: { label: "Ngừng bán", color: "default" },
};

export const PAYMENT_GATEWAY_LABELS: Record<AdminPaymentGateway, string> = {
  MOMO: "Ví MoMo",
  ZALOPAY: "Ví ZaloPay",
  BANK: "Chuyển khoản Ngân hàng",
  VNPAY: "VNPAY",
};

export const ORDER_STATUS_META: Record<
  AdminOrderStatus,
  { label: string; color: ChipColor }
> = {
  ChoThanhToan: { label: "Chờ Admin duyệt", color: "warning" },
  DaThanhToan: { label: "Đã duyệt / Thanh toán", color: "success" },
  DaHuy: { label: "Đã hủy / Từ chối", color: "default" },
  HetHan: { label: "Hết hạn", color: "default" },
  HoanTienMotPhan: { label: "Hoàn tiền một phần", color: "info" },
  DaHoanTien: { label: "Đã hoàn tiền", color: "error" },
};

export const REFUND_STATUS_META: Record<
  AdminRefundStatus,
  { label: string; color: ChipColor }
> = {
  ChoDuyet: { label: "Chờ duyệt", color: "warning" },
  DaChapNhan: { label: "Đã chấp nhận", color: "info" },
  TuChoi: { label: "Đã từ chối", color: "error" },
  ThanhCong: { label: "Hoàn tiền thành công", color: "success" },
};

export const REVIEW_STATUS_META: Record<
  AdminReviewStatus,
  { label: string; color: ChipColor }
> = {
  HienThi: { label: "Đang hiển thị", color: "success" },
  An: { label: "Đã ẩn", color: "default" },
};

export const COURSE_LEVEL_LABELS: Record<
  "CoBan" | "TrungCap" | "NangCao",
  string
> = {
  CoBan: "Cơ bản",
  TrungCap: "Trung cấp",
  NangCao: "Nâng cao",
};

export function formatDateTimeVi(isoDate: string | undefined): string {
  if (!isoDate) return "—";
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return isoDate;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(parsed));
}

export function formatDateVi(isoDate: string | undefined): string {
  if (!isoDate) return "—";
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return isoDate;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(parsed));
}

export function mergeOrdersWithStudentStore(
  adminOrders: AdminOrderRecord[],
  studentStore: StudentStore | null,
  fallbackUser?: { name: string; email: string } | null,
  allCourses: Course[] = catalogCourses,
): AdminOrderRecord[] {
  if (!studentStore || studentStore.orders.length === 0) {
    return adminOrders;
  }

  const existingIds = new Set(adminOrders.map((o) => o.id));
  const studentOrders: AdminOrderRecord[] = studentStore.orders
    .filter((order) => !existingIds.has(order.id))
    .map((order) => {
      const items = order.courseIds.map((courseId) => {
        const course = allCourses.find((c) => c.id === courseId);
        const title = course
          ? course.customTitle ?? translate("vi", course.titleKey)
          : `Khóa học #${courseId}`;
        const price = course?.priceAmount ?? 0;
        const shareDiscount =
          order.subtotal > 0
            ? Math.round((price / order.subtotal) * order.discount)
            : 0;
        return {
          courseId,
          tenKhoaHoc: title,
          giangVien: course?.instructor ?? "Giảng viên Udemy",
          giaGoc: price,
          soTienGiam: shareDiscount,
          thanhTien: Math.max(0, price - shareDiscount),
        };
      });

      const mappedStatus: AdminOrderStatus =
        order.status === "pending"
          ? "ChoThanhToan"
          : order.status === "rejected"
            ? "DaHuy"
            : "DaThanhToan";

      const gateway: AdminPaymentGateway = order.paymentMethod ?? "MOMO";

      return {
        id: order.id,
        maDonHangCode: order.id.toUpperCase(),
        tenKhachHang:
          order.buyerName || fallbackUser?.name || "Học viên trực tuyến",
        emailKhachHang:
          order.buyerEmail || fallbackUser?.email || "student@udemy-demo.vn",
        congThanhToan: gateway,
        maGiaoDich:
          order.paymentRef?.trim() ||
          `${gateway}-${order.id.replace(/[^0-9A-Z]/gi, "").slice(-8)}`,
        maGiamGia: order.couponCode,
        tongTienGoc: order.subtotal,
        soTienGiam: order.discount,
        tongThanhToan: order.total,
        trangThai: mappedStatus,
        ngayTao: order.createdAt,
        chiTiet: items,
      };
    });

  return [...studentOrders, ...adminOrders].sort(
    (a, b) => Date.parse(b.ngayTao) - Date.parse(a.ngayTao),
  );
}

export function mergeReviewsWithStudentStore(
  adminReviews: AdminReviewRecord[],
  studentStore: StudentStore | null,
  allCourses: Course[] = catalogCourses,
): AdminReviewRecord[] {
  if (!studentStore || studentStore.reviews.length === 0) {
    return adminReviews;
  }

  const existingIds = new Set(adminReviews.map((r) => r.id));
  const studentReviews: AdminReviewRecord[] = studentStore.reviews
    .filter((rev) => !existingIds.has(rev.id))
    .map((rev) => {
      const course = allCourses.find((c) => c.id === rev.courseId);
      return {
        id: rev.id,
        courseId: rev.courseId,
        tenKhoaHoc: course
          ? course.customTitle ?? translate("vi", course.titleKey)
          : `Khóa học #${rev.courseId}`,
        tenHocVien: rev.author || "Học viên",
        emailHocVien: "student@udemy-demo.vn",
        soSao: rev.rating,
        binhLuan: rev.comment,
        trangThai: "HienThi",
        ngayTao: rev.createdAt,
      };
    });

  return [...studentReviews, ...adminReviews].sort(
    (a, b) => Date.parse(b.ngayTao) - Date.parse(a.ngayTao),
  );
}

export function downloadCsvFile(filename: string, rows: string[][]): void {
  const escapeCell = (cell: string) => {
    const safe = cell.replace(/"/g, '""');
    return `"${safe}"`;
  };
  const csvBody = rows.map((row) => row.map(escapeCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csvBody}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
