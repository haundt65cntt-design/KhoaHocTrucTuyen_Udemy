export type CourseStatus =
  | "Bản nháp"
  | "Chờ duyệt"
  | "Đã duyệt"
  | "Từ chối"
  | "Ngừng bán";

export type Course = {
  id: string;
  title: string;
  category: string;
  students: number;
  price: number;
  status: CourseStatus;
  updatedAt: string;
  rating: number;
  lessons: number;
  revenue: number;
  shortDescription: string;
  description: string;
  chapters: { id: string; title: string; lessons: LessonContent[] }[];
};

export type LessonContent = {
  id: string;
  title: string;
  type: "Video" | "Tài liệu" | "Văn bản";
  content: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: "Học viên" | "Giảng viên" | "Quản trị viên";
  status: "Hoạt động" | "Bị khóa";
  joinedAt: string;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  courses: number;
};

export type Order = {
  id: string;
  customer: string;
  email: string;
  course: string;
  amount: number;
  status: "Đã thanh toán" | "Chờ thanh toán" | "Đã hoàn tiền" | "Đã hủy";
  date: string;
};

export type Coupon = {
  id: string;
  code: string;
  type: "Phần trăm" | "Số tiền";
  value: number;
  uses: number;
  limit: number;
  expiresAt: string;
  active: boolean;
};

export type RefundRequest = {
  id: string;
  orderId: string;
  customer: string;
  course: string;
  amount: number;
  reason: string;
  requestedAt: string;
  status: "Chờ duyệt" | "Đã chấp nhận" | "Từ chối" | "Đang xử lý";
};

export type Review = {
  id: string;
  student: string;
  course: string;
  rating: number;
  comment: string;
  date: string;
  visible: boolean;
};

export type Student = {
  id: string;
  name: string;
  email: string;
  course: string;
  progress: number;
  lastActive: string;
};

export type ManagementData = {
  courses: Course[];
  users: User[];
  categories: Category[];
  orders: Order[];
  coupons: Coupon[];
  refunds: RefundRequest[];
  reviews: Review[];
  students: Student[];
  commission: number;
};

export const initialManagementData: ManagementData = {
  courses: [
    {
      id: "course-101",
      title: "Lập trình React từ cơ bản đến nâng cao",
      category: "Phát triển web",
      students: 1248,
      price: 799000,
      status: "Đã duyệt",
      updatedAt: "12/05/2026",
      rating: 4.9,
      lessons: 42,
      revenue: 186420000,
      shortDescription: "Làm chủ React và xây dựng ứng dụng web hiện đại.",
      description:
        "Khóa học thực hành về React, TypeScript, quản lý trạng thái và triển khai ứng dụng.",
      chapters: [
        {
          id: "chapter-1",
          title: "Bắt đầu với React",
          lessons: [
            { id: "lesson-1", title: "Giới thiệu", type: "Video", content: "" },
            { id: "lesson-2", title: "Thiết lập môi trường", type: "Video", content: "" },
            { id: "lesson-3", title: "JSX và component", type: "Tài liệu", content: "" },
          ],
        },
        {
          id: "chapter-2",
          title: "State và tương tác",
          lessons: [
            { id: "lesson-4", title: "Props", type: "Video", content: "" },
            { id: "lesson-5", title: "State", type: "Video", content: "" },
            { id: "lesson-6", title: "Xử lý sự kiện", type: "Văn bản", content: "" },
          ],
        },
      ],
    },
    {
      id: "course-102",
      title: "TypeScript thực chiến cho Frontend",
      category: "Lập trình",
      students: 864,
      price: 649000,
      status: "Chờ duyệt",
      updatedAt: "18/05/2026",
      rating: 4.8,
      lessons: 28,
      revenue: 84370000,
      shortDescription: "Viết ứng dụng an toàn kiểu với TypeScript.",
      description: "Từ kiểu dữ liệu cơ bản đến generic và kiến trúc ứng dụng.",
      chapters: [
        {
          id: "chapter-3",
          title: "TypeScript nền tảng",
          lessons: [
            { id: "lesson-7", title: "Kiểu dữ liệu", type: "Video", content: "" },
            { id: "lesson-8", title: "Interface và type", type: "Video", content: "" },
          ],
        },
      ],
    },
    {
      id: "course-103",
      title: "Thiết kế UI/UX với Figma",
      category: "Thiết kế",
      students: 532,
      price: 499000,
      status: "Bản nháp",
      updatedAt: "20/05/2026",
      rating: 4.7,
      lessons: 19,
      revenue: 42760000,
      shortDescription: "Quy trình thiết kế sản phẩm số từ ý tưởng đến prototype.",
      description: "Thực hành nghiên cứu người dùng, wireframe và thiết kế giao diện.",
      chapters: [],
    },
    {
      id: "course-104",
      title: "Next.js App Router toàn tập",
      category: "Phát triển web",
      students: 0,
      price: 899000,
      status: "Từ chối",
      updatedAt: "22/05/2026",
      rating: 0,
      lessons: 12,
      revenue: 0,
      shortDescription: "Xây dựng website full-stack với Next.js.",
      description: "Tìm hiểu routing, Server Components và triển khai ứng dụng.",
      chapters: [],
    },
  ],
  users: [
    {
      id: "user-001",
      name: "Nguyễn Minh Anh",
      email: "minhanh@example.com",
      role: "Học viên",
      status: "Hoạt động",
      joinedAt: "20/05/2026",
    },
    {
      id: "user-002",
      name: "Trần Quốc Bảo",
      email: "quocbao@example.com",
      role: "Giảng viên",
      status: "Hoạt động",
      joinedAt: "18/05/2026",
    },
    {
      id: "user-003",
      name: "Lê Thu Hà",
      email: "thuha@example.com",
      role: "Học viên",
      status: "Bị khóa",
      joinedAt: "15/05/2026",
    },
    {
      id: "user-004",
      name: "Phạm Gia Huy",
      email: "giahuy@example.com",
      role: "Giảng viên",
      status: "Hoạt động",
      joinedAt: "11/05/2026",
    },
    {
      id: "user-005",
      name: "Võ Ngọc Lan",
      email: "ngoclan@example.com",
      role: "Học viên",
      status: "Hoạt động",
      joinedAt: "08/05/2026",
    },
  ],
  categories: [
    { id: "cat-1", name: "Phát triển web", slug: "phat-trien-web", courses: 42 },
    { id: "cat-2", name: "Kinh doanh", slug: "kinh-doanh", courses: 28 },
    { id: "cat-3", name: "Thiết kế", slug: "thiet-ke", courses: 19 },
    { id: "cat-4", name: "Marketing", slug: "marketing", courses: 16 },
    { id: "cat-5", name: "Lập trình", slug: "lap-trinh", courses: 36 },
  ],
  orders: [
    {
      id: "DH-2026-1048",
      customer: "Nguyễn Minh Anh",
      email: "minhanh@example.com",
      course: "Lập trình React từ cơ bản đến nâng cao",
      amount: 799000,
      status: "Đã thanh toán",
      date: "25/05/2026",
    },
    {
      id: "DH-2026-1047",
      customer: "Phạm Hoàng Nam",
      email: "hoangnam@example.com",
      course: "TypeScript thực chiến cho Frontend",
      amount: 649000,
      status: "Chờ thanh toán",
      date: "25/05/2026",
    },
    {
      id: "DH-2026-1046",
      customer: "Lê Thu Hà",
      email: "thuha@example.com",
      course: "Thiết kế UI/UX với Figma",
      amount: 499000,
      status: "Đã hoàn tiền",
      date: "24/05/2026",
    },
    {
      id: "DH-2026-1045",
      customer: "Trần Quốc Bảo",
      email: "quocbao@example.com",
      course: "Next.js App Router toàn tập",
      amount: 899000,
      status: "Đã thanh toán",
      date: "24/05/2026",
    },
  ],
  coupons: [
    {
      id: "coupon-1",
      code: "CHAOMUNG20",
      type: "Phần trăm",
      value: 20,
      uses: 184,
      limit: 500,
      expiresAt: "30/06/2026",
      active: true,
    },
    {
      id: "coupon-2",
      code: "HOCMOI100",
      type: "Số tiền",
      value: 100000,
      uses: 92,
      limit: 200,
      expiresAt: "15/07/2026",
      active: true,
    },
    {
      id: "coupon-3",
      code: "SUMMER25",
      type: "Phần trăm",
      value: 25,
      uses: 200,
      limit: 200,
      expiresAt: "01/05/2026",
      active: false,
    },
  ],
  refunds: [
    {
      id: "RF-081",
      orderId: "DH-2026-1046",
      customer: "Lê Thu Hà",
      course: "Thiết kế UI/UX với Figma",
      amount: 499000,
      reason: "Nội dung khóa học chưa phù hợp với mục tiêu học tập.",
      requestedAt: "25/05/2026",
      status: "Chờ duyệt",
    },
    {
      id: "RF-080",
      orderId: "DH-2026-1039",
      customer: "Đỗ Tuấn Kiệt",
      course: "Lập trình React từ cơ bản đến nâng cao",
      amount: 799000,
      reason: "Mua nhầm khóa học.",
      requestedAt: "24/05/2026",
      status: "Đang xử lý",
    },
  ],
  reviews: [
    {
      id: "review-1",
      student: "Nguyễn Minh Anh",
      course: "Lập trình React từ cơ bản đến nâng cao",
      rating: 5,
      comment: "Bài giảng rõ ràng, ví dụ thực tế và rất dễ áp dụng.",
      date: "24/05/2026",
      visible: true,
    },
    {
      id: "review-2",
      student: "Phạm Hoàng Nam",
      course: "TypeScript thực chiến cho Frontend",
      rating: 4,
      comment: "Nội dung tốt, mong có thêm phần về kiểm thử.",
      date: "23/05/2026",
      visible: true,
    },
    {
      id: "review-3",
      student: "Lê Thu Hà",
      course: "Thiết kế UI/UX với Figma",
      rating: 2,
      comment: "Đánh giá cần được quản trị viên xem xét.",
      date: "21/05/2026",
      visible: false,
    },
  ],
  students: [
    {
      id: "student-1",
      name: "Nguyễn Minh Anh",
      email: "minhanh@example.com",
      course: "Lập trình React từ cơ bản đến nâng cao",
      progress: 82,
      lastActive: "Hôm nay",
    },
    {
      id: "student-2",
      name: "Phạm Hoàng Nam",
      email: "hoangnam@example.com",
      course: "Lập trình React từ cơ bản đến nâng cao",
      progress: 64,
      lastActive: "Hôm qua",
    },
    {
      id: "student-3",
      name: "Võ Ngọc Lan",
      email: "ngoclan@example.com",
      course: "TypeScript thực chiến cho Frontend",
      progress: 38,
      lastActive: "2 ngày trước",
    },
    {
      id: "student-4",
      name: "Trần Quốc Bảo",
      email: "quocbao@example.com",
      course: "Lập trình React từ cơ bản đến nâng cao",
      progress: 100,
      lastActive: "20/05/2026",
    },
  ],
  commission: 20,
};
