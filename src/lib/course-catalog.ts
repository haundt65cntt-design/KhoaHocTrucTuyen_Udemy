import type { MessageKey } from "../i18n/messages";

export type Course = {
  id: number;
  ownerId?: number;
  ownerEmail?: string;
  titleKey: MessageKey;
  customTitle?: string;
  customCategory?: string;
  hasCustomThumbnail?: boolean;
  instructor: string;
  category: string;
  rating: string;
  reviews: string;
  students: string;
  studentCount: number;
  price: string;
  priceAmount: number;
  oldPrice: string;
  badge?: string;
  theme: string;
  image: string;
  mark: string;
};

export type CurriculumLesson = {
  id?: string;
  vodLessonId?: string | number;
  videoStatus?: "UPLOADING" | "PROCESSING" | "READY" | "FAILED";
  title: string;
  duration?: string;
  type?: "video" | "article";
  isPreview?: boolean;
  videoUrl?: string;
};

export type CurriculumSection = {
  title: string;
  lessons: string[];
  lessonItems?: CurriculumLesson[];
};

export type CourseDetails = {
  description: string;
  outcomes: string[];
  requirements: string[];
  targetAudiences?: string[];
  curriculum: CurriculumSection[];
  hasCertificate?: boolean;
  downloadableResources?: number;
  practiceTests?: number;
};

export const categories: { value: string; label: MessageKey }[] = [
  { value: "Tất cả", label: "categoryAll" },
  { value: "Lập trình", label: "categoryDevelopment" },
  { value: "Thiết kế", label: "categoryDesign" },
  { value: "Kinh doanh", label: "categoryBusiness" },
  { value: "Marketing", label: "categoryMarketing" },
  { value: "Phát triển bản thân", label: "categoryPersonal" },
];

export const categoryMessages: Record<string, MessageKey> = {
  "Lập trình": "categoryDevelopment",
  "Thiết kế": "categoryDesign",
  "Kinh doanh": "categoryBusiness",
  Marketing: "categoryMarketing",
  "Phát triển bản thân": "categoryPersonal",
};

export const courses: Course[] = [
  {
    id: 1,
    titleKey: "courseWeb",
    instructor: "Nguyễn Hoàng Nam",
    category: "Lập trình",
    rating: "4.8",
    reviews: "2.4k",
    students: "18.320",
    studentCount: 18320,
    price: "299.000đ",
    priceAmount: 299000,
    oldPrice: "899.000đ",
    badge: "Bán chạy nhất",
    theme: "cover-purple",
    image:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=720&q=85",
    mark: "</>",
  },
  {
    id: 2,
    titleKey: "courseDesign",
    instructor: "Lê Minh Anh",
    category: "Thiết kế",
    rating: "4.9",
    reviews: "1.8k",
    students: "12.640",
    studentCount: 12640,
    price: "349.000đ",
    priceAmount: 349000,
    oldPrice: "999.000đ",
    badge: "Được yêu thích",
    theme: "cover-orange",
    image:
      "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=720&q=85",
    mark: "✳",
  },
  {
    id: 3,
    titleKey: "courseMarketing",
    instructor: "Trần Quỳnh Chi",
    category: "Marketing",
    rating: "4.7",
    reviews: "986",
    students: "9.850",
    studentCount: 9850,
    price: "279.000đ",
    priceAmount: 279000,
    oldPrice: "799.000đ",
    theme: "cover-blue",
    image:
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=720&q=85",
    mark: "↗",
  },
  {
    id: 4,
    titleKey: "courseData",
    instructor: "Phạm Đức Long",
    category: "Lập trình",
    rating: "4.8",
    reviews: "1.2k",
    students: "10.420",
    studentCount: 10420,
    price: "329.000đ",
    priceAmount: 329000,
    oldPrice: "899.000đ",
    theme: "cover-green",
    image:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=720&q=85",
    mark: "01",
  },
  {
    id: 5,
    titleKey: "courseFinance",
    instructor: "Đỗ Thanh Tùng",
    category: "Kinh doanh",
    rating: "4.9",
    reviews: "742",
    students: "6.210",
    studentCount: 6210,
    price: "199.000đ",
    priceAmount: 199000,
    oldPrice: "599.000đ",
    theme: "cover-pink",
    image:
      "https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?auto=format&fit=crop&w=720&q=85",
    mark: "₫",
  },
  {
    id: 6,
    titleKey: "courseCommunication",
    instructor: "Vũ Bảo Ngọc",
    category: "Phát triển bản thân",
    rating: "4.8",
    reviews: "653",
    students: "5.430",
    studentCount: 5430,
    price: "249.000đ",
    priceAmount: 249000,
    oldPrice: "699.000đ",
    theme: "cover-yellow",
    image:
      "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=720&q=85",
    mark: "✦",
  },
];

export const courseDetails: Record<number, CourseDetails> = {
  1: {
    description:
      "Tự xây dựng website hiện đại từ cấu trúc HTML, giao diện CSS đến các tương tác bằng JavaScript.",
    outcomes: [
      "Tạo trang web responsive với HTML và CSS.",
      "Viết JavaScript để xử lý các tương tác phổ biến.",
      "Hoàn thiện một website cá nhân từ đầu đến cuối.",
    ],
    requirements: ["Máy tính có kết nối Internet.", "Không yêu cầu kinh nghiệm lập trình trước."],
    curriculum: [
      { title: "Làm quen với nền tảng web", lessons: ["Cách một website hoạt động", "Công cụ và môi trường lập trình"] },
      { title: "Xây dựng giao diện", lessons: ["HTML semantic và cấu trúc trang", "CSS layout và responsive"] },
      { title: "Thêm tương tác và hoàn thiện", lessons: ["JavaScript căn bản", "Thực hành xây dựng website"] },
    ],
  },
  2: {
    description:
      "Khám phá quy trình thiết kế sản phẩm số, từ nghiên cứu người dùng đến nguyên mẫu giao diện có thể kiểm thử.",
    outcomes: [
      "Phân tích nhu cầu và hành trình của người dùng.",
      "Tạo wireframe, prototype và giao diện nhất quán.",
      "Trình bày quyết định thiết kế dựa trên trải nghiệm người dùng.",
    ],
    requirements: ["Có máy tính để thực hành thiết kế.", "Chưa cần kinh nghiệm UI/UX."],
    curriculum: [
      { title: "Nền tảng trải nghiệm người dùng", lessons: ["Tư duy lấy người dùng làm trung tâm", "Nghiên cứu và xác định vấn đề"] },
      { title: "Thiết kế giao diện", lessons: ["Wireframe và hệ thống thị giác", "Thiết kế component trong Figma"] },
      { title: "Prototype và bàn giao", lessons: ["Tạo prototype có tương tác", "Kiểm thử và hoàn thiện sản phẩm"] },
    ],
  },
  3: {
    description:
      "Nắm quy trình lập kế hoạch, triển khai và đo lường các chiến dịch digital marketing cho doanh nghiệp.",
    outcomes: [
      "Xác định khách hàng mục tiêu và thông điệp phù hợp.",
      "Lập kế hoạch nội dung và kênh quảng bá.",
      "Đọc chỉ số cơ bản để đánh giá hiệu quả chiến dịch.",
    ],
    requirements: ["Không yêu cầu kiến thức marketing trước.", "Có thể thực hành với một sản phẩm hoặc ý tưởng bất kỳ."],
    curriculum: [
      { title: "Khách hàng và chiến lược", lessons: ["Chân dung khách hàng mục tiêu", "Xây dựng thông điệp thương hiệu"] },
      { title: "Kênh và nội dung số", lessons: ["Nội dung cho mạng xã hội", "Tổng quan quảng cáo trực tuyến"] },
      { title: "Đo lường hiệu quả", lessons: ["Các chỉ số marketing cơ bản", "Đọc báo cáo và tối ưu chiến dịch"] },
    ],
  },
  4: {
    description:
      "Thực hành làm sạch, truy vấn và trực quan hóa dữ liệu bằng Python cùng SQL qua các ví dụ gần với thực tế.",
    outcomes: [
      "Viết truy vấn SQL để khai thác dữ liệu.",
      "Xử lý dữ liệu với các công cụ Python phổ biến.",
      "Tóm tắt kết quả bằng biểu đồ và phân tích cơ bản.",
    ],
    requirements: ["Biết sử dụng máy tính ở mức cơ bản.", "Không bắt buộc đã biết Python hoặc SQL."],
    curriculum: [
      { title: "Bắt đầu với dữ liệu", lessons: ["Quy trình phân tích dữ liệu", "Chuẩn bị môi trường Python"] },
      { title: "SQL và xử lý dữ liệu", lessons: ["Truy vấn và tổng hợp dữ liệu", "Làm sạch dữ liệu với Python"] },
      { title: "Phân tích và trình bày", lessons: ["Khám phá dữ liệu", "Trực quan hóa kết quả"] },
    ],
  },
  5: {
    description:
      "Xây dựng thói quen quản lý thu chi, lập ngân sách và đặt mục tiêu tài chính phù hợp với bản thân.",
    outcomes: [
      "Theo dõi thu nhập và chi tiêu cá nhân.",
      "Lập ngân sách và kế hoạch tiết kiệm thực tế.",
      "Đánh giá các mục tiêu tài chính dài hạn.",
    ],
    requirements: ["Không yêu cầu kiến thức tài chính trước.", "Chuẩn bị các mục tiêu tài chính bạn muốn cải thiện."],
    curriculum: [
      { title: "Hiểu tình hình tài chính cá nhân", lessons: ["Tổng quan dòng tiền", "Phân loại thu nhập và chi tiêu"] },
      { title: "Lập kế hoạch tài chính", lessons: ["Tạo ngân sách linh hoạt", "Xây dựng quỹ dự phòng"] },
      { title: "Duy trì mục tiêu dài hạn", lessons: ["Theo dõi tiến độ", "Điều chỉnh kế hoạch theo hoàn cảnh"] },
    ],
  },
  6: {
    description:
      "Rèn luyện cách chuẩn bị nội dung, trình bày ý tưởng rõ ràng và giao tiếp tự tin trong học tập lẫn công việc.",
    outcomes: [
      "Sắp xếp ý tưởng thành một bài nói mạch lạc.",
      "Sử dụng giọng nói và ngôn ngữ cơ thể hiệu quả.",
      "Trình bày tự tin trước nhóm hoặc khán giả.",
    ],
    requirements: ["Không cần kinh nghiệm thuyết trình.", "Sẵn sàng luyện tập qua các bài thực hành ngắn."],
    curriculum: [
      { title: "Chuẩn bị nội dung", lessons: ["Xác định mục tiêu bài nói", "Tạo cấu trúc dễ theo dõi"] },
      { title: "Trình bày tự tin", lessons: ["Giọng nói và ngôn ngữ cơ thể", "Kết nối với người nghe"] },
      { title: "Thực hành và cải thiện", lessons: ["Xử lý hồi hộp", "Tự đánh giá và nâng cấp bài nói"] },
    ],
  },
};
