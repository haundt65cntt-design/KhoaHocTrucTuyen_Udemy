import { courses as catalogCourses, type Course } from "./course-catalog";
import { translate } from "../i18n/messages";
import type {
  AdminCourseRecord,
  AdminCourseStatus,
  AdminOrderRecord,
  AdminOrderStatus,
  AdminPaymentGateway,
  AdminRefundStatus,
  AdminReviewRecord,
  AdminReviewStatus,
  AdminStore,
  AdminUserRecord,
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
  STRIPE: "Thẻ (Stripe)",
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

      const gateway: AdminPaymentGateway = order.paymentMethod ?? "STRIPE";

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

export type ComputedUserActivity = {
  user: AdminUserRecord;
  courseCount: number;
  totalAmount: number;
  orderCount: number;
};

export type ComputedCourseMetric = {
  course: AdminCourseRecord;
  paidEnrollments: number;
  paidRevenue: number;
  platformShare: number;
  instructorShare: number;
  averageRating: number;
  reviewCount: number;
};

export type ComputedCategoryMetric = {
  id: number;
  name: string;
  slug: string;
  coursesCount: number;
  enrollmentsCount: number;
  paidRevenue: number;
  courseSharePercent: number;
};

export type UnifiedPlatformMetrics = {
  allOrders: AdminOrderRecord[];
  allReviews: AdminReviewRecord[];
  paidOrders: AdminOrderRecord[];
  pendingOrders: AdminOrderRecord[];
  refundedOrders: AdminOrderRecord[];
  cancelledOrders: AdminOrderRecord[];
  userBreakdown: {
    total: number;
    hocVien: number;
    giangVien: number;
    admin: number;
    active: number;
    locked: number;
    inactive: number;
  };
  courseBreakdown: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
    draftOrDisabled: number;
  };
  finance: {
    grossBeforeDiscount: number;
    discountTotal: number;
    paidRevenue: number;
    pendingRevenue: number;
    refundedAmount: number;
    commissionRate: number;
    platformCommission: number;
    instructorPayout: number;
  };
  pendingQueue: {
    pendingOrders: number;
    pendingCourses: number;
    pendingRefunds: number;
    hiddenReviews: number;
    visibleReviews: number;
    activeCoupons: number;
    totalPendingApprovals: number;
  };
  userActivities: ComputedUserActivity[];
  courseMetrics: ComputedCourseMetric[];
  categoryMetrics: ComputedCategoryMetric[];
};

export function computeUnifiedPlatformMetrics(
  store: AdminStore,
  studentStore: StudentStore | null,
  ordersSubset?: AdminOrderRecord[],
): UnifiedPlatformMetrics {
  const allOrders =
    ordersSubset ?? mergeOrdersWithStudentStore(store.orders, studentStore);
  const allReviews = mergeReviewsWithStudentStore(store.reviews, studentStore);

  const paidOrders = allOrders.filter((o) => o.trangThai === "DaThanhToan");
  const pendingOrders = allOrders.filter((o) => o.trangThai === "ChoThanhToan");
  const refundedOrders = allOrders.filter(
    (o) => o.trangThai === "DaHoanTien" || o.trangThai === "HoanTienMotPhan",
  );
  const cancelledOrders = allOrders.filter(
    (o) => o.trangThai === "DaHuy" || o.trangThai === "HetHan",
  );

  const grossBeforeDiscount = paidOrders.reduce(
    (sum, o) => sum + o.tongTienGoc,
    0,
  );
  const discountTotal = paidOrders.reduce((sum, o) => sum + o.soTienGiam, 0);
  const paidRevenue = paidOrders.reduce((sum, o) => sum + o.tongThanhToan, 0);
  const pendingRevenue = pendingOrders.reduce(
    (sum, o) => sum + o.tongThanhToan,
    0,
  );
  const refundedAmount = refundedOrders.reduce(
    (sum, o) => sum + o.tongThanhToan,
    0,
  );

  const commissionRate = store.settings.tyLeHoaHongNenTang;
  const platformCommission = Math.round(paidRevenue * (commissionRate / 100));
  const instructorPayout = paidRevenue - platformCommission;

  const userBreakdown = {
    total: store.users.length,
    hocVien: store.users.filter((u) => u.vaiTro === "HocVien").length,
    giangVien: store.users.filter((u) => u.vaiTro === "GiangVien").length,
    admin: store.users.filter((u) => u.vaiTro === "Admin").length,
    active: store.users.filter((u) => u.trangThai === "HoatDong").length,
    locked: store.users.filter((u) => u.trangThai === "BiKhoa").length,
    inactive: store.users.filter((u) => u.trangThai === "NgungHoatDong").length,
  };

  const courseBreakdown = {
    total: store.courses.length,
    approved: store.courses.filter((c) => c.trangThai === "DaDuyet").length,
    pending: store.courses.filter((c) => c.trangThai === "ChoDuyet").length,
    rejected: store.courses.filter((c) => c.trangThai === "TuChoi").length,
    draftOrDisabled: store.courses.filter(
      (c) => c.trangThai === "BanNhap" || c.trangThai === "NgungBan",
    ).length,
  };

  const pendingRefunds = store.refunds.filter(
    (r) => r.trangThai === "ChoDuyet",
  ).length;
  const visibleReviews = allReviews.filter(
    (r) => r.trangThai === "HienThi",
  ).length;
  const hiddenReviews = allReviews.filter((r) => r.trangThai === "An").length;
  const activeCoupons = store.coupons.filter((c) => c.dangHoatDong).length;

  const courseMetrics: ComputedCourseMetric[] = store.courses.map((course) => {
    let paidEnrollments = 0;
    let coursePaidRev = 0;
    for (const order of paidOrders) {
      for (const item of order.chiTiet) {
        if (
          item.courseId === course.id ||
          item.tenKhoaHoc === course.tenKhoaHoc
        ) {
          paidEnrollments += 1;
          coursePaidRev += item.thanhTien;
        }
      }
    }
    const visibleCourseReviews = allReviews.filter(
      (r) => r.courseId === course.id && r.trangThai === "HienThi",
    );
    const reviewCount = visibleCourseReviews.length;
    const averageRating =
      reviewCount > 0
        ? Number(
            (
              visibleCourseReviews.reduce((s, r) => s + r.soSao, 0) /
              reviewCount
            ).toFixed(2),
          )
        : 0;
    const platformShare = Math.round(coursePaidRev * (commissionRate / 100));
    return {
      course,
      paidEnrollments,
      paidRevenue: coursePaidRev,
      platformShare,
      instructorShare: coursePaidRev - platformShare,
      averageRating,
      reviewCount,
    };
  });

  const userActivities: ComputedUserActivity[] = store.users.map((user) => {
    if (user.vaiTro === "GiangVien") {
      const taughtCourses = courseMetrics.filter(
        (m) =>
          m.course.emailGiangVien.toLowerCase() === user.email.toLowerCase() ||
          m.course.giangVien === user.hoTen,
      );
      const totalAmount = taughtCourses.reduce(
        (sum, m) => sum + m.instructorShare,
        0,
      );
      const totalStudents = taughtCourses.reduce(
        (sum, m) => sum + m.paidEnrollments,
        0,
      );
      return {
        user,
        courseCount: taughtCourses.length,
        totalAmount,
        orderCount: totalStudents,
      };
    }

    if (user.vaiTro === "HocVien") {
      const userPaidOrders = paidOrders.filter(
        (o) => o.emailKhachHang.toLowerCase() === user.email.toLowerCase(),
      );
      const purchasedCourseIds = new Set<number>();
      let totalAmount = 0;
      for (const order of userPaidOrders) {
        totalAmount += order.tongThanhToan;
        for (const item of order.chiTiet) {
          purchasedCourseIds.add(item.courseId);
        }
      }
      return {
        user,
        courseCount: purchasedCourseIds.size,
        totalAmount,
        orderCount: userPaidOrders.length,
      };
    }

    return {
      user,
      courseCount: 0,
      totalAmount: 0,
      orderCount: 0,
    };
  });

  const totalCoursesCount = Math.max(store.courses.length, 1);
  const categoryMetrics: ComputedCategoryMetric[] = store.categories.map(
    (cat) => {
      const catMetrics = courseMetrics.filter(
        (m) => m.course.danhMuc === cat.tenDanhMuc,
      );
      return {
        id: cat.id,
        name: cat.tenDanhMuc,
        slug: cat.duongDan,
        coursesCount: catMetrics.length,
        enrollmentsCount: catMetrics.reduce(
          (sum, m) => sum + m.paidEnrollments,
          0,
        ),
        paidRevenue: catMetrics.reduce((sum, m) => sum + m.paidRevenue, 0),
        courseSharePercent: Math.round(
          (catMetrics.length / totalCoursesCount) * 100,
        ),
      };
    },
  );

  return {
    allOrders,
    allReviews,
    paidOrders,
    pendingOrders,
    refundedOrders,
    cancelledOrders,
    userBreakdown,
    courseBreakdown,
    finance: {
      grossBeforeDiscount,
      discountTotal,
      paidRevenue,
      pendingRevenue,
      refundedAmount,
      commissionRate,
      platformCommission,
      instructorPayout,
    },
    pendingQueue: {
      pendingOrders: pendingOrders.length,
      pendingCourses: courseBreakdown.pending,
      pendingRefunds,
      hiddenReviews,
      visibleReviews,
      activeCoupons,
      totalPendingApprovals: pendingOrders.length + pendingRefunds,
    },
    userActivities,
    courseMetrics,
    categoryMetrics,
  };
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
