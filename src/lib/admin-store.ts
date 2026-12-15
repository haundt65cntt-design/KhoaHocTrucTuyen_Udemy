import type { BackendUserRecord } from "./auth-api";
import { setStudentOrderStatus } from "./student-store";

export type AdminUserRole = "HocVien" | "GiangVien" | "Admin";
export type AdminUserStatus = "HoatDong" | "NgungHoatDong" | "BiKhoa";

export type AdminUserRecord = {
  id: number;
  hoTen: string;
  email: string;
  vaiTro: AdminUserRole;
  trangThai: AdminUserStatus;
  ngayTao: string;
  soKhoaHoc: number;
  tongChiTieu: number;
  gioiThieu: string;
  lyDoKhoa?: string;
};

export type AdminCategoryRecord = {
  id: number;
  tenDanhMuc: string;
  duongDan: string;
  moTa: string;
  ngayTao: string;
};

export type AdminCourseStatus =
  | "BanNhap"
  | "ChoDuyet"
  | "DaDuyet"
  | "TuChoi"
  | "NgungBan";

export type AdminCourseRecord = {
  id: number;
  tenKhoaHoc: string;
  duongDan: string;
  giangVien: string;
  emailGiangVien: string;
  danhMuc: string;
  trinhDo: "CoBan" | "TrungCap" | "NangCao";
  giaGoc: number;
  giaKhuyenMai: number | null;
  trangThai: AdminCourseStatus;
  lyDoTuChoi?: string;
  moTaNgan: string;
  soBaiHoc: number;
  soHocVien: number;
  anhBia: string;
  ngayTao: string;
  ngayXuatBan?: string;
};

export type AdminOrderStatus =
  | "ChoThanhToan"
  | "DaThanhToan"
  | "DaHuy"
  | "HetHan"
  | "HoanTienMotPhan"
  | "DaHoanTien";

export type AdminPaymentGateway = "STRIPE" | "VNPAY" | "MOMO" | "ZALOPAY" | "BANK";

export type AdminOrderItem = {
  courseId: number;
  tenKhoaHoc: string;
  giangVien: string;
  giaGoc: number;
  soTienGiam: number;
  thanhTien: number;
};

export type AdminOrderRecord = {
  id: string;
  maDonHangCode: string;
  tenKhachHang: string;
  emailKhachHang: string;
  congThanhToan: AdminPaymentGateway;
  maGiaoDich: string;
  maGiamGia: string | null;
  tongTienGoc: number;
  soTienGiam: number;
  tongThanhToan: number;
  trangThai: AdminOrderStatus;
  ngayTao: string;
  chiTiet: AdminOrderItem[];
};

export type AdminCouponType = "PhanTram" | "TienMat";

export type AdminCouponRecord = {
  id: number;
  maCode: string;
  loaiGiamGia: AdminCouponType;
  giaTriGiam: number;
  giamToiDa: number | null;
  donHangToiThieu: number;
  soLuongSuDung: number | null;
  soLanDaSuDung: number;
  ngayBatDau: string;
  ngayKetThuc: string;
  dangHoatDong: boolean;
};

export type AdminRefundStatus =
  | "ChoDuyet"
  | "DaChapNhan"
  | "TuChoi"
  | "ThanhCong";

export type AdminRefundRecord = {
  id: number;
  orderId: string;
  maDonHangCode: string;
  tenHocVien: string;
  emailHocVien: string;
  tenKhoaHoc: string;
  lyDo: string;
  soTienHoan: number;
  trangThai: AdminRefundStatus;
  ghiChuQuanTri: string;
  ngayYeuCau: string;
  ngayXuLy?: string;
};

export type AdminReviewStatus = "HienThi" | "An";

export type AdminReviewRecord = {
  id: string;
  courseId: number;
  tenKhoaHoc: string;
  tenHocVien: string;
  emailHocVien: string;
  soSao: number;
  binhLuan: string;
  trangThai: AdminReviewStatus;
  ngayTao: string;
};

export type CommissionAuditEntry = {
  id: string;
  ngayCapNhat: string;
  nguoiCapNhat: string;
  tyLeCu: number;
  tyLeMoi: number;
  ghiChu: string;
};

export type AdminCommissionSettings = {
  tyLeHoaHongNenTang: number;
  tyLeHoaHongGioiThieu: number;
  thoiGianGiuTienNgay: number;
  hanMucRutToiThieu: number;
  thoiHanHoanTienNgay: number;
  tuDongDoiSoatCuoiThang: boolean;
  ghiChuChinhSach: string;
  lichSuThayDoi: CommissionAuditEntry[];
};

export type AdminStore = {
  users: AdminUserRecord[];
  categories: AdminCategoryRecord[];
  courses: AdminCourseRecord[];
  orders: AdminOrderRecord[];
  coupons: AdminCouponRecord[];
  refunds: AdminRefundRecord[];
  reviews: AdminReviewRecord[];
  settings: AdminCommissionSettings;
};

export type AdminStoreSnapshot = {
  store: AdminStore | null;
  error: string | null;
};

const STORAGE_KEY = "udemy-admin-demo-v1";
const STORE_CHANGE_EVENT = "udemy-admin-demo-change";

const serverSnapshot: AdminStoreSnapshot = { store: null, error: null };
let cachedRaw: string | null | undefined;
let cachedReadError: string | null = null;
let cachedSnapshot = serverSnapshot;

export function slugifyVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} ₫`;
}

function createInitialStore(): AdminStore {
  return {
    users: [
      {
        id: 1,
        hoTen: "Quản trị viên Hệ thống",
        email: "admin@udemy-demo.vn",
        vaiTro: "Admin",
        trangThai: "HoatDong",
        ngayTao: "2026-01-10T08:00:00.000Z",
        soKhoaHoc: 0,
        tongChiTieu: 0,
        gioiThieu: "Quản trị nền tảng đào tạo trực tuyến và kiểm duyệt nội dung.",
      },
      {
        id: 2,
        hoTen: "Nguyễn Hoàng Nam",
        email: "nam.nguyen@instructor.vn",
        vaiTro: "GiangVien",
        trangThai: "HoatDong",
        ngayTao: "2026-02-04T09:15:00.000Z",
        soKhoaHoc: 4,
        tongChiTieu: 0,
        gioiThieu: "Kỹ sư Fullstack 8 năm kinh nghiệm, chuyên đào tạo HTML/CSS, React và TypeScript.",
      },
      {
        id: 3,
        hoTen: "Lê Minh Anh",
        email: "minhanh.design@instructor.vn",
        vaiTro: "GiangVien",
        trangThai: "HoatDong",
        ngayTao: "2026-02-18T10:30:00.000Z",
        soKhoaHoc: 3,
        tongChiTieu: 0,
        gioiThieu: "Product Designer tại startup fintech, giảng viên UI/UX thực chiến.",
      },
      {
        id: 4,
        hoTen: "Phạm Đức Long",
        email: "long.data@instructor.vn",
        vaiTro: "GiangVien",
        trangThai: "HoatDong",
        ngayTao: "2026-03-02T14:20:00.000Z",
        soKhoaHoc: 1,
        tongChiTieu: 0,
        gioiThieu: "Senior Data Analyst chuyên Python, SQL và Power BI.",
      },
      {
        id: 9,
        hoTen: "Trần Quỳnh Chi",
        email: "chi.marketing@instructor.vn",
        vaiTro: "GiangVien",
        trangThai: "HoatDong",
        ngayTao: "2026-03-03T09:00:00.000Z",
        soKhoaHoc: 1,
        tongChiTieu: 0,
        gioiThieu: "Chuyên gia Digital Marketing, SEO và tối ưu chuyển đổi.",
      },
      {
        id: 10,
        hoTen: "Đỗ Thanh Tùng",
        email: "tung.do@instructor.vn",
        vaiTro: "GiangVien",
        trangThai: "HoatDong",
        ngayTao: "2026-03-10T09:00:00.000Z",
        soKhoaHoc: 2,
        tongChiTieu: 0,
        gioiThieu: "Giảng viên tài chính doanh nghiệp, Excel và kỹ năng quản trị.",
      },
      {
        id: 11,
        hoTen: "Vũ Bảo Ngọc",
        email: "ngoc.vu@instructor.vn",
        vaiTro: "GiangVien",
        trangThai: "HoatDong",
        ngayTao: "2026-03-25T09:00:00.000Z",
        soKhoaHoc: 1,
        tongChiTieu: 0,
        gioiThieu: "Chuyên gia đào tạo giao tiếp và thuyết trình doanh nghiệp.",
      },
      {
        id: 5,
        hoTen: "Trần Gia Bảo",
        email: "giabao.student@gmail.com",
        vaiTro: "HocVien",
        trangThai: "HoatDong",
        ngayTao: "2026-04-12T07:45:00.000Z",
        soKhoaHoc: 2,
        tongChiTieu: 583200,
        gioiThieu: "Sinh viên năm cuối CNTT đang theo lộ trình Frontend.",
      },
      {
        id: 6,
        hoTen: "Vũ Thị Thu Hà",
        email: "thuha.vu@gmail.com",
        vaiTro: "HocVien",
        trangThai: "HoatDong",
        ngayTao: "2026-05-05T11:10:00.000Z",
        soKhoaHoc: 2,
        tongChiTieu: 608000,
        gioiThieu: "Chuyên viên Marketing nâng cao kỹ năng phân tích số liệu.",
      },
      {
        id: 7,
        hoTen: "Đặng Quốc Khánh",
        email: "khanh.spam@gmail.com",
        vaiTro: "HocVien",
        trangThai: "BiKhoa",
        ngayTao: "2026-05-20T16:00:00.000Z",
        soKhoaHoc: 0,
        tongChiTieu: 0,
        gioiThieu: "Học viên khóa lập trình Web.",
        lyDoKhoa: "Vi phạm chính sách bình luận spam nhiều lần trên trang khóa học.",
      },
      {
        id: 8,
        hoTen: "Hoàng Thảo Vy",
        email: "thaovy.hoang@gmail.com",
        vaiTro: "HocVien",
        trangThai: "NgungHoatDong",
        ngayTao: "2026-06-08T08:30:00.000Z",
        soKhoaHoc: 0,
        tongChiTieu: 0,
        gioiThieu: "Nhân viên văn phòng học Excel và kỹ năng giao tiếp.",
      },
      {
        id: 12,
        hoTen: "Nguyễn Minh Quân",
        email: "quan.nm@gmail.com",
        vaiTro: "HocVien",
        trangThai: "HoatDong",
        ngayTao: "2026-10-01T08:30:00.000Z",
        soKhoaHoc: 1,
        tongChiTieu: 269100,
        gioiThieu: "Lập trình viên mở rộng kỹ năng Web Fullstack.",
      },
    ],
    categories: [
      {
        id: 1,
        tenDanhMuc: "Lập trình",
        duongDan: "lap-trinh",
        moTa: "Phát triển Web, Mobile, Backend, Data Science và AI.",
        ngayTao: "2026-01-12T08:00:00.000Z",
      },
      {
        id: 2,
        tenDanhMuc: "Thiết kế",
        duongDan: "thiet-ke",
        moTa: "UI/UX Design, Figma, đồ họa sản phẩm và hệ thống thiết kế.",
        ngayTao: "2026-01-12T08:05:00.000Z",
      },
      {
        id: 3,
        tenDanhMuc: "Kinh doanh",
        duongDan: "kinh-doanh",
        moTa: "Tài chính doanh nghiệp, quản trị dự án, Excel và chiến lược.",
        ngayTao: "2026-01-12T08:10:00.000Z",
      },
      {
        id: 4,
        tenDanhMuc: "Marketing",
        duongDan: "marketing",
        moTa: "Digital Marketing, SEO, Content và Performance Ads.",
        ngayTao: "2026-01-12T08:15:00.000Z",
      },
      {
        id: 5,
        tenDanhMuc: "Phát triển bản thân",
        duongDan: "phat-trien-ban-than",
        moTa: "Giao tiếp thuyết trình, lãnh đạo và quản lý thời gian.",
        ngayTao: "2026-01-12T08:20:00.000Z",
      },
    ],
    courses: [
      {
        id: 1,
        tenKhoaHoc: "Lập trình Web từ A đến Z với HTML, CSS & JavaScript",
        duongDan: "lap-trinh-web-tu-a-den-z",
        giangVien: "Nguyễn Hoàng Nam",
        emailGiangVien: "nam.nguyen@instructor.vn",
        danhMuc: "Lập trình",
        trinhDo: "CoBan",
        giaGoc: 899000,
        giaKhuyenMai: 299000,
        trangThai: "DaDuyet",
        moTaNgan: "Xây dựng website responsive hoàn chỉnh từ nền tảng đến dự án thực tế.",
        soBaiHoc: 48,
        soHocVien: 18320,
        anhBia:
          "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-02-10T09:00:00.000Z",
        ngayXuatBan: "2026-02-14T10:00:00.000Z",
      },
      {
        id: 2,
        tenKhoaHoc: "UI/UX Design thực chiến: Từ ý tưởng đến sản phẩm",
        duongDan: "ui-ux-design-thuc-chien",
        giangVien: "Lê Minh Anh",
        emailGiangVien: "minhanh.design@instructor.vn",
        danhMuc: "Thiết kế",
        trinhDo: "TrungCap",
        giaGoc: 999000,
        giaKhuyenMai: 349000,
        trangThai: "DaDuyet",
        moTaNgan: "Thiết kế wireframe, prototype trên Figma và quy trình kiểm thử người dùng.",
        soBaiHoc: 36,
        soHocVien: 12640,
        anhBia:
          "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-02-22T09:00:00.000Z",
        ngayXuatBan: "2026-02-25T14:00:00.000Z",
      },
      {
        id: 3,
        tenKhoaHoc: "Digital Marketing toàn diện: SEO, Ads & Social Media",
        duongDan: "digital-marketing-toan-dien",
        giangVien: "Trần Quỳnh Chi",
        emailGiangVien: "chi.marketing@instructor.vn",
        danhMuc: "Marketing",
        trinhDo: "CoBan",
        giaGoc: 799000,
        giaKhuyenMai: 279000,
        trangThai: "DaDuyet",
        moTaNgan: "Xây dựng chiến dịch tăng trưởng đa kênh và tối ưu tỷ lệ chuyển đổi.",
        soBaiHoc: 32,
        soHocVien: 9850,
        anhBia:
          "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-03-04T09:00:00.000Z",
        ngayXuatBan: "2026-03-08T11:30:00.000Z",
      },
      {
        id: 4,
        tenKhoaHoc: "Phân tích dữ liệu với Python và SQL từ cơ bản",
        duongDan: "phan-tich-du-lieu-python-sql",
        giangVien: "Phạm Đức Long",
        emailGiangVien: "long.data@instructor.vn",
        danhMuc: "Lập trình",
        trinhDo: "TrungCap",
        giaGoc: 899000,
        giaKhuyenMai: 329000,
        trangThai: "DaDuyet",
        moTaNgan: "Làm sạch dữ liệu với Pandas, truy vấn SQL và trực quan hóa báo cáo.",
        soBaiHoc: 42,
        soHocVien: 10420,
        anhBia:
          "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-03-14T09:00:00.000Z",
        ngayXuatBan: "2026-03-18T10:00:00.000Z",
      },
      {
        id: 5,
        tenKhoaHoc: "Tài chính doanh nghiệp & Excel nâng cao",
        duongDan: "tai-chinh-doanh-nghiep-excel",
        giangVien: "Đỗ Thanh Tùng",
        emailGiangVien: "tung.do@instructor.vn",
        danhMuc: "Kinh doanh",
        trinhDo: "TrungCap",
        giaGoc: 599000,
        giaKhuyenMai: 199000,
        trangThai: "DaDuyet",
        moTaNgan: "Phân tích báo cáo tài chính, dòng tiền và mô hình dự báo trên Excel.",
        soBaiHoc: 24,
        soHocVien: 6210,
        anhBia:
          "https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-03-20T09:00:00.000Z",
        ngayXuatBan: "2026-03-22T10:00:00.000Z",
      },
      {
        id: 6,
        tenKhoaHoc: "Kỹ năng giao tiếp & thuyết trình nơi công sở",
        duongDan: "ky-nang-giao-tiep-thuyet-trinh",
        giangVien: "Vũ Bảo Ngọc",
        emailGiangVien: "ngoc.vu@instructor.vn",
        danhMuc: "Phát triển bản thân",
        trinhDo: "CoBan",
        giaGoc: 699000,
        giaKhuyenMai: 249000,
        trangThai: "DaDuyet",
        moTaNgan: "Rèn luyện phong thái tự tin, trình bày mạch lạc và đàm phán hiệu quả.",
        soBaiHoc: 20,
        soHocVien: 5430,
        anhBia:
          "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-04-01T09:00:00.000Z",
        ngayXuatBan: "2026-04-03T10:00:00.000Z",
      },
      {
        id: 101,
        tenKhoaHoc: "NestJS Microservices & PostgreSQL Production",
        duongDan: "nestjs-microservices-postgresql",
        giangVien: "Nguyễn Hoàng Nam",
        emailGiangVien: "nam.nguyen@instructor.vn",
        danhMuc: "Lập trình",
        trinhDo: "NangCao",
        giaGoc: 1299000,
        giaKhuyenMai: 499000,
        trangThai: "ChoDuyet",
        moTaNgan: "Kiến trúc microservices với NestJS, RabbitMQ, Prisma và Docker.",
        soBaiHoc: 54,
        soHocVien: 0,
        anhBia:
          "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-12-07T08:15:00.000Z",
      },
      {
        id: 102,
        tenKhoaHoc: "Figma Design System cho Team Sản phẩm",
        duongDan: "figma-design-system-team",
        giangVien: "Lê Minh Anh",
        emailGiangVien: "minhanh.design@instructor.vn",
        danhMuc: "Thiết kế",
        trinhDo: "TrungCap",
        giaGoc: 899000,
        giaKhuyenMai: 379000,
        trangThai: "ChoDuyet",
        moTaNgan: "Chuẩn hóa Design Token, Variables và thư viện Component đa nền tảng.",
        soBaiHoc: 28,
        soHocVien: 0,
        anhBia:
          "https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-12-08T10:40:00.000Z",
      },
      {
        id: 103,
        tenKhoaHoc: "Kỹ năng thuyết trình điều hành cuộc họp hiệu quả",
        duongDan: "ky-nang-thuyet-trinh-dieu-hanh",
        giangVien: "Đỗ Thanh Tùng",
        emailGiangVien: "tung.do@instructor.vn",
        danhMuc: "Phát triển bản thân",
        trinhDo: "CoBan",
        giaGoc: 599000,
        giaKhuyenMai: 249000,
        trangThai: "TuChoi",
        lyDoTuChoi: "Âm thanh bài giảng chương 2 bị rè, chưa có video xem trước miễn phí.",
        moTaNgan: "Xây dựng cấu trúc bài trình bày thuyết phục dành cho quản lý.",
        soBaiHoc: 18,
        soHocVien: 0,
        anhBia:
          "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=720&q=85",
        ngayTao: "2026-11-28T13:00:00.000Z",
      },
    ],
    orders: [
      {
        id: "ord-20261201",
        maDonHangCode: "UDM-20261201-8421",
        tenKhachHang: "Trần Gia Bảo",
        emailKhachHang: "giabao.student@gmail.com",
        congThanhToan: "VNPAY",
        maGiaoDich: "VNP99201844",
        maGiamGia: "UDEMY10",
        tongTienGoc: 648000,
        soTienGiam: 64800,
        tongThanhToan: 583200,
        trangThai: "DaThanhToan",
        ngayTao: "2026-12-01T09:20:00.000Z",
        chiTiet: [
          {
            courseId: 1,
            tenKhoaHoc: "Lập trình Web từ A đến Z với HTML, CSS & JavaScript",
            giangVien: "Nguyễn Hoàng Nam",
            giaGoc: 299000,
            soTienGiam: 29900,
            thanhTien: 269100,
          },
          {
            courseId: 2,
            tenKhoaHoc: "UI/UX Design thực chiến: Từ ý tưởng đến sản phẩm",
            giangVien: "Lê Minh Anh",
            giaGoc: 349000,
            soTienGiam: 34900,
            thanhTien: 314100,
          },
        ],
      },
      {
        id: "ord-20261203",
        maDonHangCode: "UDM-20261203-3190",
        tenKhachHang: "Vũ Thị Thu Hà",
        emailKhachHang: "thuha.vu@gmail.com",
        congThanhToan: "MOMO",
        maGiaoDich: "MOMO77120411",
        maGiamGia: null,
        tongTienGoc: 608000,
        soTienGiam: 0,
        tongThanhToan: 608000,
        trangThai: "DaThanhToan",
        ngayTao: "2026-12-03T15:45:00.000Z",
        chiTiet: [
          {
            courseId: 3,
            tenKhoaHoc: "Digital Marketing toàn diện: SEO, Ads & Social Media",
            giangVien: "Trần Quỳnh Chi",
            giaGoc: 279000,
            soTienGiam: 0,
            thanhTien: 279000,
          },
          {
            courseId: 4,
            tenKhoaHoc: "Phân tích dữ liệu với Python và SQL từ cơ bản",
            giangVien: "Phạm Đức Long",
            giaGoc: 329000,
            soTienGiam: 0,
            thanhTien: 329000,
          },
        ],
      },
      {
        id: "ord-20261206",
        maDonHangCode: "UDM-20261206-5504",
        tenKhachHang: "Hoàng Thảo Vy",
        emailKhachHang: "thaovy.hoang@gmail.com",
        congThanhToan: "VNPAY",
        maGiaoDich: "VNP88112209",
        maGiamGia: "WELCOME50K",
        tongTienGoc: 349000,
        soTienGiam: 50000,
        tongThanhToan: 299000,
        trangThai: "ChoThanhToan",
        ngayTao: "2026-12-06T11:10:00.000Z",
        chiTiet: [
          {
            courseId: 2,
            tenKhoaHoc: "UI/UX Design thực chiến: Từ ý tưởng đến sản phẩm",
            giangVien: "Lê Minh Anh",
            giaGoc: 349000,
            soTienGiam: 50000,
            thanhTien: 299000,
          },
        ],
      },
      {
        id: "ord-20261124",
        maDonHangCode: "UDM-20261124-1109",
        tenKhachHang: "Đặng Quốc Khánh",
        emailKhachHang: "khanh.spam@gmail.com",
        congThanhToan: "MOMO",
        maGiaoDich: "MOMO66109822",
        maGiamGia: null,
        tongTienGoc: 329000,
        soTienGiam: 0,
        tongThanhToan: 329000,
        trangThai: "DaHoanTien",
        ngayTao: "2026-11-24T17:30:00.000Z",
        chiTiet: [
          {
            courseId: 4,
            tenKhoaHoc: "Phân tích dữ liệu với Python và SQL từ cơ bản",
            giangVien: "Phạm Đức Long",
            giaGoc: 329000,
            soTienGiam: 0,
            thanhTien: 329000,
          },
        ],
      },
      {
        id: "ord-20261018",
        maDonHangCode: "UDM-20261018-4012",
        tenKhachHang: "Nguyễn Minh Quân",
        emailKhachHang: "quan.nm@gmail.com",
        congThanhToan: "VNPAY",
        maGiaoDich: "VNP77401122",
        maGiamGia: "UDEMY10",
        tongTienGoc: 299000,
        soTienGiam: 29900,
        tongThanhToan: 269100,
        trangThai: "DaThanhToan",
        ngayTao: "2026-10-18T10:00:00.000Z",
        chiTiet: [
          {
            courseId: 1,
            tenKhoaHoc: "Lập trình Web từ A đến Z với HTML, CSS & JavaScript",
            giangVien: "Nguyễn Hoàng Nam",
            giaGoc: 299000,
            soTienGiam: 29900,
            thanhTien: 269100,
          },
        ],
      },
    ],
    coupons: [
      {
        id: 1,
        maCode: "UDEMY10",
        loaiGiamGia: "PhanTram",
        giaTriGiam: 10,
        giamToiDa: 150000,
        donHangToiThieu: 200000,
        soLuongSuDung: 500,
        soLanDaSuDung: 148,
        ngayBatDau: "2026-01-01",
        ngayKetThuc: "2026-12-31",
        dangHoatDong: true,
      },
      {
        id: 2,
        maCode: "WELCOME50K",
        loaiGiamGia: "TienMat",
        giaTriGiam: 50000,
        giamToiDa: null,
        donHangToiThieu: 250000,
        soLuongSuDung: 200,
        soLanDaSuDung: 74,
        ngayBatDau: "2026-06-01",
        ngayKetThuc: "2026-12-31",
        dangHoatDong: true,
      },
      {
        id: 3,
        maCode: "FLASH25",
        loaiGiamGia: "PhanTram",
        giaTriGiam: 25,
        giamToiDa: 200000,
        donHangToiThieu: 400000,
        soLuongSuDung: 100,
        soLanDaSuDung: 92,
        ngayBatDau: "2026-11-20",
        ngayKetThuc: "2026-12-20",
        dangHoatDong: true,
      },
      {
        id: 4,
        maCode: "SUMMER2026",
        loaiGiamGia: "PhanTram",
        giaTriGiam: 15,
        giamToiDa: 100000,
        donHangToiThieu: 0,
        soLuongSuDung: 300,
        soLanDaSuDung: 300,
        ngayBatDau: "2026-06-01",
        ngayKetThuc: "2026-08-31",
        dangHoatDong: false,
      },
    ],
    refunds: [
      {
        id: 1,
        orderId: "ord-20261203",
        maDonHangCode: "UDM-20261203-3190",
        tenHocVien: "Vũ Thị Thu Hà",
        emailHocVien: "thuha.vu@gmail.com",
        tenKhoaHoc: "Phân tích dữ liệu với Python và SQL từ cơ bản",
        lyDo: "Tôi chọn nhầm khóa học nâng cao, muốn đổi sang khóa cơ bản hơn.",
        soTienHoan: 329000,
        trangThai: "ChoDuyet",
        ghiChuQuanTri: "",
        ngayYeuCau: "2026-12-08T09:15:00.000Z",
      },
      {
        id: 2,
        orderId: "ord-20261201",
        maDonHangCode: "UDM-20261201-8421",
        tenHocVien: "Trần Gia Bảo",
        emailHocVien: "giabao.student@gmail.com",
        tenKhoaHoc: "UI/UX Design thực chiến: Từ ý tưởng đến sản phẩm",
        lyDo: "Chưa phù hợp với mục tiêu công việc hiện tại (mới học 10% thời lượng).",
        soTienHoan: 314100,
        trangThai: "ChoDuyet",
        ghiChuQuanTri: "",
        ngayYeuCau: "2026-12-08T14:20:00.000Z",
      },
      {
        id: 3,
        orderId: "ord-20261124",
        maDonHangCode: "UDM-20261124-1109",
        tenHocVien: "Đặng Quốc Khánh",
        emailHocVien: "khanh.spam@gmail.com",
        tenKhoaHoc: "Phân tích dữ liệu với Python và SQL từ cơ bản",
        lyDo: "Thanh toán trùng đơn trong ngày.",
        soTienHoan: 329000,
        trangThai: "ThanhCong",
        ghiChuQuanTri: "Đã đối soát giao dịch MOMO và hoàn tiền toàn phần.",
        ngayYeuCau: "2026-11-25T08:00:00.000Z",
        ngayXuLy: "2026-11-25T11:30:00.000Z",
      },
      {
        id: 4,
        orderId: "ord-20261018",
        maDonHangCode: "UDM-20261018-4012",
        tenHocVien: "Nguyễn Minh Quân",
        emailHocVien: "quan.nm@gmail.com",
        tenKhoaHoc: "Lập trình Web từ A đến Z với HTML, CSS & JavaScript",
        lyDo: "Đã học hết khóa nhưng muốn xin hoàn tiền.",
        soTienHoan: 269100,
        trangThai: "TuChoi",
        ghiChuQuanTri: "Quá thời hạn hoàn tiền 30 ngày và học viên đã hoàn thành 100% khóa học.",
        ngayYeuCau: "2026-11-28T16:10:00.000Z",
        ngayXuLy: "2026-11-29T09:05:00.000Z",
      },
    ],
    reviews: [
      {
        id: "rev-1",
        courseId: 1,
        tenKhoaHoc: "Lập trình Web từ A đến Z với HTML, CSS & JavaScript",
        tenHocVien: "Trần Gia Bảo",
        emailHocVien: "giabao.student@gmail.com",
        soSao: 5,
        binhLuan: "Khóa học giải thích rất dễ hiểu, phần Flexbox và Responsive thực chiến cực kỳ hữu ích.",
        trangThai: "HienThi",
        ngayTao: "2026-12-02T10:15:00.000Z",
      },
      {
        id: "rev-2",
        courseId: 2,
        tenKhoaHoc: "UI/UX Design thực chiến: Từ ý tưởng đến sản phẩm",
        tenHocVien: "Vũ Thị Thu Hà",
        emailHocVien: "thuha.vu@gmail.com",
        soSao: 5,
        binhLuan: "Giảng viên hướng dẫn Figma từng bước rõ ràng, có bài tập thiết kế portfolio thực tế.",
        trangThai: "HienThi",
        ngayTao: "2026-12-04T15:30:00.000Z",
      },
      {
        id: "rev-3",
        courseId: 3,
        tenKhoaHoc: "Digital Marketing toàn diện: SEO, Ads & Social Media",
        tenHocVien: "Hoàng Thảo Vy",
        emailHocVien: "thaovy.hoang@gmail.com",
        soSao: 4,
        binhLuan: "Nội dung tổng quan tốt, mong cập nhật thêm phần đo lường GA4 phiên bản mới.",
        trangThai: "HienThi",
        ngayTao: "2026-12-05T19:00:00.000Z",
      },
      {
        id: "rev-4",
        courseId: 1,
        tenKhoaHoc: "Lập trình Web từ A đến Z với HTML, CSS & JavaScript",
        tenHocVien: "Đặng Quốc Khánh",
        emailHocVien: "khanh.spam@gmail.com",
        soSao: 1,
        binhLuan: "Bấm vào link quảng cáo bên ngoài để nhận tài liệu miễn phí nhé mọi người...",
        trangThai: "An",
        ngayTao: "2026-12-06T07:45:00.000Z",
      },
    ],
    settings: {
      tyLeHoaHongNenTang: 30,
      tyLeHoaHongGioiThieu: 3,
      thoiGianGiuTienNgay: 14,
      hanMucRutToiThieu: 500000,
      thoiHanHoanTienNgay: 30,
      tuDongDoiSoatCuoiThang: true,
      ghiChuChinhSach:
        "Áp dụng mức chia sẻ doanh thu chuẩn 70% giảng viên / 30% nền tảng cho đơn hàng từ thị trường tự nhiên.",
      lichSuThayDoi: [
        {
          id: "audit-1",
          ngayCapNhat: "2026-11-01T08:00:00.000Z",
          nguoiCapNhat: "admin@udemy-demo.vn",
          tyLeCu: 35,
          tyLeMoi: 30,
          ghiChu: "Điều chỉnh giảm phí nền tảng hỗ trợ giảng viên mới Q4/2026.",
        },
      ],
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidAdminStore(value: unknown): value is AdminStore {
  return (
    isRecord(value) &&
    Array.isArray(value.users) &&
    Array.isArray(value.categories) &&
    Array.isArray(value.courses) &&
    Array.isArray(value.orders) &&
    Array.isArray(value.coupons) &&
    Array.isArray(value.refunds) &&
    Array.isArray(value.reviews) &&
    isRecord(value.settings) &&
    typeof value.settings.tyLeHoaHongNenTang === "number"
  );
}

export function readAdminStore(): AdminStore {
  if (typeof window === "undefined") {
    return createInitialStore();
  }
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialStore();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Dữ liệu quản trị trong trình duyệt không hợp lệ.");
  }

  if (!isValidAdminStore(parsed)) {
    throw new Error("Dữ liệu quản trị trong trình duyệt không đúng định dạng.");
  }

  return parsed;
}

export function saveAdminStore(store: AdminStore): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  window.dispatchEvent(new Event(STORE_CHANGE_EVENT));
}

export function resetAdminDemoStore(): AdminStore {
  const initial = createInitialStore();
  saveAdminStore(initial);
  return initial;
}

export function getAdminStoreSnapshot(): AdminStoreSnapshot {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const initial = createInitialStore();
      raw = JSON.stringify(initial);
      window.localStorage.setItem(STORAGE_KEY, raw);
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể đọc dữ liệu quản trị trong trình duyệt.";
    if (cachedReadError === message) {
      return cachedSnapshot;
    }
    cachedRaw = undefined;
    cachedReadError = message;
    cachedSnapshot = { store: null, error: message };
    return cachedSnapshot;
  }

  if (cachedReadError === null && raw === cachedRaw) {
    return cachedSnapshot;
  }

  cachedReadError = null;
  cachedRaw = raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isValidAdminStore(parsed)) {
      throw new Error("Dữ liệu quản trị không đúng định dạng.");
    }
    cachedSnapshot = { store: parsed, error: null };
  } catch (error) {
    cachedSnapshot = {
      store: null,
      error:
        error instanceof Error
          ? error.message
          : "Không thể đọc dữ liệu quản trị trong trình duyệt.",
    };
  }

  return cachedSnapshot;
}

export function subscribeToAdminStore(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(STORE_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(STORE_CHANGE_EVENT, onStoreChange);
  };
}

export function toggleUserLock(
  userId: number,
  nextStatus: AdminUserStatus,
  lyDoKhoa?: string,
): AdminStore {
  const store = readAdminStore();
  const nextStore: AdminStore = {
    ...store,
    users: store.users.map((user) =>
      user.id === userId
        ? {
            ...user,
            trangThai: nextStatus,
            lyDoKhoa:
              nextStatus === "BiKhoa"
                ? lyDoKhoa?.trim() || "Vi phạm quy định nền tảng"
                : undefined,
          }
        : user,
    ),
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function upsertCategory(input: {
  id?: number;
  tenDanhMuc: string;
  duongDan: string;
  moTa: string;
}): AdminStore {
  const store = readAdminStore();
  const name = input.tenDanhMuc.trim();
  const slug = slugifyVietnamese(input.duongDan || name);
  const description = input.moTa.trim();

  if (!name) {
    throw new Error("Vui lòng nhập tên danh mục.");
  }
  if (!slug) {
    throw new Error("Đường dẫn danh mục không hợp lệ.");
  }

  const duplicateSlug = store.categories.some(
    (item) => item.duongDan === slug && item.id !== input.id,
  );
  if (duplicateSlug) {
    throw new Error("Đường dẫn danh mục đã tồn tại.");
  }

  let nextCategories: AdminCategoryRecord[];
  if (input.id) {
    const oldCategory = store.categories.find((c) => c.id === input.id);
    nextCategories = store.categories.map((cat) =>
      cat.id === input.id
        ? { ...cat, tenDanhMuc: name, duongDan: slug, moTa: description }
        : cat,
    );
    const updatedCourses =
      oldCategory && oldCategory.tenDanhMuc !== name
        ? store.courses.map((course) =>
            course.danhMuc === oldCategory.tenDanhMuc
              ? { ...course, danhMuc: name }
              : course,
          )
        : store.courses;
    const nextStore = {
      ...store,
      categories: nextCategories,
      courses: updatedCourses,
    };
    saveAdminStore(nextStore);
    return nextStore;
  }

  const nextId =
    store.categories.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  nextCategories = [
    {
      id: nextId,
      tenDanhMuc: name,
      duongDan: slug,
      moTa: description,
      ngayTao: new Date().toISOString(),
    },
    ...store.categories,
  ];
  const nextStore = { ...store, categories: nextCategories };
  saveAdminStore(nextStore);
  return nextStore;
}

export function deleteCategory(categoryId: number): AdminStore {
  const store = readAdminStore();
  const nextStore: AdminStore = {
    ...store,
    categories: store.categories.filter((item) => item.id !== categoryId),
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function updateCourseApproval(input: {
  courseId: number;
  trangThai: AdminCourseStatus;
  lyDoTuChoi?: string;
}): AdminStore {
  const store = readAdminStore();
  const now = new Date().toISOString();
  const nextStore: AdminStore = {
    ...store,
    courses: store.courses.map((course) => {
      if (course.id !== input.courseId) {
        return course;
      }
      return {
        ...course,
        trangThai: input.trangThai,
        lyDoTuChoi:
          input.trangThai === "TuChoi"
            ? input.lyDoTuChoi?.trim() || "Nội dung chưa đạt tiêu chuẩn kiểm duyệt."
            : undefined,
        ngayXuatBan:
          input.trangThai === "DaDuyet"
            ? course.ngayXuatBan ?? now
            : course.ngayXuatBan,
      };
    }),
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function upsertCoupon(
  input: Omit<AdminCouponRecord, "id" | "soLanDaSuDung"> & { id?: number },
): AdminStore {
  const store = readAdminStore();
  const maCode = input.maCode.trim().toUpperCase();
  if (!maCode) {
    throw new Error("Vui lòng nhập mã giảm giá.");
  }
  const duplicate = store.coupons.some(
    (item) => item.maCode === maCode && item.id !== input.id,
  );
  if (duplicate) {
    throw new Error("Mã giảm giá này đã tồn tại.");
  }
  if (input.giaTriGiam <= 0) {
    throw new Error("Giá trị giảm phải lớn hơn 0.");
  }
  if (input.loaiGiamGia === "PhanTram" && input.giaTriGiam > 100) {
    throw new Error("Phần trăm giảm không được vượt quá 100%.");
  }
  if (input.ngayBatDau > input.ngayKetThuc) {
    throw new Error("Ngày kết thúc phải sau ngày bắt đầu.");
  }

  let nextCoupons: AdminCouponRecord[];
  if (input.id) {
    nextCoupons = store.coupons.map((coupon) =>
      coupon.id === input.id ? { ...coupon, ...input, maCode } : coupon,
    );
  } else {
    const nextId =
      store.coupons.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    nextCoupons = [
      {
        ...input,
        id: nextId,
        maCode,
        soLanDaSuDung: 0,
      },
      ...store.coupons,
    ];
  }

  const nextStore = { ...store, coupons: nextCoupons };
  saveAdminStore(nextStore);
  return nextStore;
}

export function toggleCouponStatus(couponId: number): AdminStore {
  const store = readAdminStore();
  const nextStore: AdminStore = {
    ...store,
    coupons: store.coupons.map((coupon) =>
      coupon.id === couponId
        ? { ...coupon, dangHoatDong: !coupon.dangHoatDong }
        : coupon,
    ),
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function deleteCoupon(couponId: number): AdminStore {
  const store = readAdminStore();
  const nextStore: AdminStore = {
    ...store,
    coupons: store.coupons.filter((coupon) => coupon.id !== couponId),
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function processRefundRequest(input: {
  refundId: number;
  trangThai: "DaChapNhan" | "ThanhCong" | "TuChoi";
  ghiChuQuanTri: string;
}): AdminStore {
  const store = readAdminStore();
  const target = store.refunds.find((item) => item.id === input.refundId);
  if (!target) {
    throw new Error("Không tìm thấy yêu cầu hoàn tiền.");
  }

  const now = new Date().toISOString();
  const nextRefunds = store.refunds.map((refund) =>
    refund.id === input.refundId
      ? {
          ...refund,
          trangThai: input.trangThai,
          ghiChuQuanTri: input.ghiChuQuanTri.trim(),
          ngayXuLy: now,
        }
      : refund,
  );

  const shouldRefundOrder =
    input.trangThai === "DaChapNhan" || input.trangThai === "ThanhCong";
  if (shouldRefundOrder && target.orderId.startsWith("demo-")) {
    setStudentOrderStatus(target.orderId, "rejected");
  }
  const nextOrders = shouldRefundOrder
    ? store.orders.map((order) =>
        order.id === target.orderId
          ? {
              ...order,
              trangThai:
                target.soTienHoan < order.tongThanhToan
                  ? ("HoanTienMotPhan" as const)
                  : ("DaHoanTien" as const),
            }
          : order,
      )
    : store.orders;

  const nextStore: AdminStore = {
    ...store,
    refunds: nextRefunds,
    orders: nextOrders,
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function incrementCouponUsage(maCode: string): AdminStore {
  const normalized = maCode.trim().toUpperCase();
  const store = readAdminStore();
  const nextStore: AdminStore = {
    ...store,
    coupons: store.coupons.map((coupon) =>
      coupon.maCode === normalized
        ? { ...coupon, soLanDaSuDung: coupon.soLanDaSuDung + 1 }
        : coupon,
    ),
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function updateOrderApproval(
  orderId: string,
  nextStatus: "DaThanhToan" | "DaHuy",
): AdminStore {
  if (orderId.startsWith("demo-")) {
    setStudentOrderStatus(
      orderId,
      nextStatus === "DaThanhToan" ? "approved" : "rejected",
    );
  }
  const store = readAdminStore();
  const nextStore: AdminStore = {
    ...store,
    orders: store.orders.map((order) =>
      order.id === orderId ? { ...order, trangThai: nextStatus } : order,
    ),
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function submitStudentRefundRequest(input: {
  orderId: string;
  maDonHangCode: string;
  tenHocVien: string;
  emailHocVien: string;
  tenKhoaHoc: string;
  lyDo: string;
  soTienHoan: number;
}): AdminStore {
  const store = readAdminStore();
  const alreadyPending = store.refunds.some(
    (item) =>
      item.orderId === input.orderId &&
      item.tenKhoaHoc === input.tenKhoaHoc &&
      item.trangThai === "ChoDuyet",
  );
  if (alreadyPending) {
    throw new Error("Bạn đã gửi yêu cầu hoàn tiền cho khóa học này và đang chờ duyệt.");
  }
  const nextId =
    store.refunds.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const nextStore: AdminStore = {
    ...store,
    refunds: [
      {
        id: nextId,
        orderId: input.orderId,
        maDonHangCode: input.maDonHangCode,
        tenHocVien: input.tenHocVien,
        emailHocVien: input.emailHocVien,
        tenKhoaHoc: input.tenKhoaHoc,
        lyDo: input.lyDo.trim(),
        soTienHoan: input.soTienHoan,
        trangThai: "ChoDuyet",
        ghiChuQuanTri: "",
        ngayYeuCau: new Date().toISOString(),
      },
      ...store.refunds,
    ],
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function toggleReviewVisibility(
  reviewId: string,
  nextStatus: AdminReviewStatus,
  fallbackReview?: AdminReviewRecord,
): AdminStore {
  const store = readAdminStore();
  const exists = store.reviews.some((review) => review.id === reviewId);
  const nextReviews = exists
    ? store.reviews.map((review) =>
        review.id === reviewId ? { ...review, trangThai: nextStatus } : review,
      )
    : fallbackReview
      ? [{ ...fallbackReview, trangThai: nextStatus }, ...store.reviews]
      : store.reviews;

  const nextStore: AdminStore = {
    ...store,
    reviews: nextReviews,
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function updateCommissionSettings(input: {
  tyLeHoaHongNenTang: number;
  tyLeHoaHongGioiThieu: number;
  thoiGianGiuTienNgay: number;
  hanMucRutToiThieu: number;
  thoiHanHoanTienNgay: number;
  tuDongDoiSoatCuoiThang: boolean;
  ghiChuChinhSach: string;
  nguoiCapNhat: string;
}): AdminStore {
  const store = readAdminStore();
  const previousRate = store.settings.tyLeHoaHongNenTang;
  const changedRate = previousRate !== input.tyLeHoaHongNenTang;

  const nextAudit = changedRate
    ? [
        {
          id: `audit-${Date.now()}`,
          ngayCapNhat: new Date().toISOString(),
          nguoiCapNhat: input.nguoiCapNhat,
          tyLeCu: previousRate,
          tyLeMoi: input.tyLeHoaHongNenTang,
          ghiChu:
            input.ghiChuChinhSach.trim() ||
            "Cập nhật tỷ lệ hoa hồng nền tảng.",
        },
        ...store.settings.lichSuThayDoi,
      ]
    : store.settings.lichSuThayDoi;

  const nextStore: AdminStore = {
    ...store,
    settings: {
      tyLeHoaHongNenTang: input.tyLeHoaHongNenTang,
      tyLeHoaHongGioiThieu: input.tyLeHoaHongGioiThieu,
      thoiGianGiuTienNgay: input.thoiGianGiuTienNgay,
      hanMucRutToiThieu: input.hanMucRutToiThieu,
      thoiHanHoanTienNgay: input.thoiHanHoanTienNgay,
      tuDongDoiSoatCuoiThang: input.tuDongDoiSoatCuoiThang,
      ghiChuChinhSach: input.ghiChuChinhSach.trim(),
      lichSuThayDoi: nextAudit,
    },
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function ensureUserInAdminStore(input: {
  hoTen: string;
  email: string;
  vaiTro: AdminUserRole;
  gioiThieu?: string;
}): AdminStore {
  const store = readAdminStore();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = store.users.find(
    (user) => user.email.toLowerCase() === normalizedEmail,
  );
  if (existing) {
    if (
      existing.hoTen === input.hoTen.trim() &&
      (!input.gioiThieu || existing.gioiThieu === input.gioiThieu.trim())
    ) {
      return store;
    }
    const updated: AdminStore = {
      ...store,
      users: store.users.map((user) =>
        user.id === existing.id
          ? {
              ...user,
              hoTen: input.hoTen.trim() || user.hoTen,
              gioiThieu: input.gioiThieu?.trim() || user.gioiThieu,
            }
          : user,
      ),
    };
    saveAdminStore(updated);
    return updated;
  }

  const nextId =
    store.users.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const nextStore: AdminStore = {
    ...store,
    users: [
      ...store.users,
      {
        id: nextId,
        hoTen: input.hoTen.trim() || "Người dùng mới",
        email: input.email.trim(),
        vaiTro: input.vaiTro,
        trangThai: "HoatDong",
        ngayTao: new Date().toISOString(),
        soKhoaHoc: 0,
        tongChiTieu: 0,
        gioiThieu:
          input.gioiThieu?.trim() ||
          (input.vaiTro === "GiangVien"
            ? "Giảng viên mới trên hệ thống."
            : "Học viên đăng ký trên hệ thống."),
      },
    ],
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function submitInstructorCourse(input: {
  id: number;
  tenKhoaHoc: string;
  giangVien: string;
  emailGiangVien: string;
  danhMuc: string;
  trinhDo: "CoBan" | "TrungCap" | "NangCao";
  giaGoc: number;
  giaKhuyenMai: number | null;
  moTaNgan: string;
  soBaiHoc: number;
  anhBia?: string;
}): AdminStore {
  const afterUser = ensureUserInAdminStore({
    hoTen: input.giangVien,
    email: input.emailGiangVien,
    vaiTro: "GiangVien",
  });
  const slug = slugifyVietnamese(input.tenKhoaHoc) || `khoa-hoc-${input.id}`;
  const nextCourse: AdminCourseRecord = {
    id: input.id,
    tenKhoaHoc: input.tenKhoaHoc.trim(),
    duongDan: slug,
    giangVien: input.giangVien.trim(),
    emailGiangVien: input.emailGiangVien.trim(),
    danhMuc: input.danhMuc,
    trinhDo: input.trinhDo,
    giaGoc: input.giaGoc,
    giaKhuyenMai: input.giaKhuyenMai,
    trangThai: "DaDuyet",
    moTaNgan: input.moTaNgan.trim() || "Khóa học mới gửi từ Giảng viên.",
    soBaiHoc: input.soBaiHoc,
    soHocVien: 0,
    anhBia:
      input.anhBia ||
      "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=720&q=85",
    ngayTao: new Date().toISOString(),
    ngayXuatBan: new Date().toISOString(),
  };

  const exists = afterUser.courses.some((course) => course.id === input.id);
  const nextCourses = exists
    ? afterUser.courses.map((course) =>
        course.id === input.id ? nextCourse : course,
      )
    : [nextCourse, ...afterUser.courses];

  const nextStore: AdminStore = {
    ...afterUser,
    courses: nextCourses,
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function deleteInstructorCourse(courseId: number): AdminStore {
  const store = readAdminStore();
  const nextStore: AdminStore = {
    ...store,
    courses: store.courses.filter((course) => course.id !== courseId),
  };
  saveAdminStore(nextStore);
  return nextStore;
}

export function syncBackendUsersToAdminStore(
  backendUsers: BackendUserRecord[],
): AdminStore {
  const store = readAdminStore();
  if (backendUsers.length === 0) {
    return store;
  }

  const existingByEmail = new Map(
    store.users.map((user) => [user.email.toLowerCase(), user]),
  );
  const usedIds = new Set(store.users.map((user) => user.id));
  let maxId = store.users.reduce((max, item) => Math.max(max, item.id), 1000);

  for (const bUser of backendUsers) {
    const key = bUser.email.toLowerCase();
    const prev = existingByEmail.get(key);
    let assignedId = prev?.id;
    if (assignedId === undefined) {
      if (!usedIds.has(bUser.maNguoiDung)) {
        assignedId = bUser.maNguoiDung;
      } else {
        maxId += 1;
        assignedId = maxId;
      }
      usedIds.add(assignedId);
    }

    const nextRole: AdminUserRole =
      bUser.vaiTro === "Admin" || bUser.vaiTro === "GiangVien"
        ? bUser.vaiTro
        : "HocVien";
    const nextStatus: AdminUserStatus =
      prev?.lyDoKhoa && prev.trangThai === "BiKhoa"
        ? "BiKhoa"
        : bUser.trangThai === "BiKhoa" || bUser.trangThai === "NgungHoatDong"
          ? bUser.trangThai
          : "HoatDong";

    existingByEmail.set(key, {
      id: assignedId,
      hoTen: bUser.hoTen,
      email: bUser.email,
      vaiTro: nextRole,
      trangThai: nextStatus,
      ngayTao: prev?.ngayTao ?? new Date().toISOString(),
      soKhoaHoc: prev?.soKhoaHoc ?? 0,
      tongChiTieu: prev?.tongChiTieu ?? 0,
      gioiThieu:
        prev?.gioiThieu ??
        (nextRole === "Admin"
          ? "Quản trị viên hệ thống."
          : nextRole === "GiangVien"
            ? "Giảng viên trên nền tảng Udemy."
            : "Tài khoản học viên đăng ký qua hệ thống xác thực."),
      lyDoKhoa: prev?.lyDoKhoa,
    });
  }

  const mergedUsers = Array.from(existingByEmail.values());
  const nextStore: AdminStore = {
    ...store,
    users: mergedUsers,
  };
  saveAdminStore(nextStore);
  return nextStore;
}
