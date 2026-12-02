"use client";

import { FormEvent, ReactNode, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AccountBalanceWalletRounded,
  AddRounded,
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  AttachMoneyRounded,
  CheckRounded,
  CloseRounded,
  DeleteOutlineRounded,
  DescriptionRounded,
  EditRounded,
  FileDownloadRounded,
  GroupsRounded,
  MenuBookRounded,
  PersonOffRounded,
  PaymentsRounded,
  PlayCircleOutlineRounded,
  RateReviewRounded,
  ReceiptLongRounded,
  SearchRounded,
  StarRounded,
  ShoppingBagRounded,
  SyncAltRounded,
  TextSnippetRounded,
  TrendingUpRounded,
  VideoLibraryRounded,
  PeopleAltRounded,
  VisibilityOffRounded,
  VisibilityRounded,
} from "@mui/icons-material";
import { Button, MenuItem, TextField } from "@mui/material";
import {
  Category,
  Course,
  CourseStatus,
  Coupon,
  LessonContent,
  Order,
  RefundRequest,
  Review,
  Student,
  User,
} from "../management/management-data";
import { useManagementData } from "../management/management-provider";
import styles from "../management/management.module.css";

export type ManagementPageView =
  | "instructor-dashboard"
  | "instructor-courses"
  | "instructor-course-create"
  | "instructor-course-edit"
  | "instructor-students"
  | "instructor-earnings"
  | "admin-dashboard"
  | "admin-users"
  | "admin-categories"
  | "admin-courses"
  | "admin-orders"
  | "admin-coupons"
  | "admin-refunds"
  | "admin-reviews"
  | "admin-reports"
  | "admin-settings";

type ManagementPageProps = {
  view: ManagementPageView;
  courseId?: string;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function PageIntro({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.pageIntro}>
      <div>
        <p className={styles.eyebrow}>UDemy LEARNING MANAGEMENT</p>
        <h1>{title}</h1>
        <p className={styles.pageDescription}>{description}</p>
      </div>
      {action && <div className={styles.pageAction}>{action}</div>}
    </div>
  );
}

function PanelTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.panelTitle}>
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon,
  tone = "purple",
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone?: "purple" | "green" | "orange" | "blue";
}) {
  return (
    <article className={styles.statCard}>
      <div className={styles.statTop}>
        <span className={styles.statLabel}>{label}</span>
        <span className={`${styles.statIcon} ${styles[`tone${tone}`]}`}>
          {icon}
        </span>
      </div>
      <strong className={styles.statValue}>{value}</strong>
      <span className={styles.statDetail}>
        <TrendingUpRounded />
        {detail}
      </span>
    </article>
  );
}

function StatusTag({ value }: { value: string }) {
  const tone =
    value === "Đã duyệt" ||
    value === "Đã thanh toán" ||
    value === "Hoạt động" ||
    value === "Đã chấp nhận" ||
    value === "Đã hiển thị"
      ? "success"
      : value === "Chờ duyệt" ||
          value === "Chờ thanh toán" ||
          value === "Đang xử lý" ||
          value === "Bản nháp"
        ? "warning"
        : value === "Từ chối" ||
            value === "Đã hủy" ||
            value === "Bị khóa" ||
            value === "Đã hoàn tiền" ||
            value === "Đã ẩn" ||
            value === "Ngừng bán"
          ? "danger"
          : "neutral";

  return <span className={`${styles.statusTag} ${styles[`status${tone}`]}`}>{value}</span>;
}

function SearchBox({
  value,
  onChange,
  placeholder = "Tìm kiếm...",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className={styles.searchBox}>
      <SearchRounded aria-hidden="true" />
      <input
        aria-label={placeholder}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        value={value}
      />
    </label>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className={styles.notice} role="status">
      <CheckRounded />
      <span>{children}</span>
    </div>
  );
}

function TableFrame({ children }: { children: ReactNode }) {
  return <div className={styles.tableScroll}><table className={styles.table}>{children}</table></div>;
}

function RevenueBars({ values }: { values: number[] }) {
  const labels = ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8"];
  return (
    <div className={styles.chart} role="img" aria-label="Biểu đồ doanh thu theo tháng">
      <div className={styles.chartGrid}>
        {[0, 1, 2, 3].map((line) => <span key={line} />)}
      </div>
      <div className={styles.chartBars}>
        {values.map((value, index) => (
          <div className={styles.chartColumn} key={`${labels[index]}-${value}`}>
            <div className={styles.chartBarTrack}>
              <span style={{ height: `${value}%` }} />
            </div>
            <small>{labels[index]}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function InstructorDashboard() {
  const { data } = useManagementData();
  const courses = data.courses.filter((course) => course.status !== "Từ chối");
  const studentCount = courses.reduce((sum, course) => sum + course.students, 0);
  const revenue = courses.reduce((sum, course) => sum + course.revenue, 0);
  const activeCourses = courses.filter((course) => course.status === "Đã duyệt").length;

  return (
    <div className={styles.page}>
      <PageIntro
        title="Chào buổi sáng, Nguyễn An 👋"
        description="Theo dõi hiệu quả giảng dạy và hoạt động khóa học của bạn."
        action={<Button className={styles.primaryButton} component={Link} href="/instructor/courses/create" startIcon={<AddRounded />}>Tạo khóa học</Button>}
      />
      <div className={styles.statGrid}>
        <StatCard label="Khóa học đang bán" value={`${activeCourses}`} detail="+2 khóa học tháng này" icon={<MenuBookRounded />} />
        <StatCard label="Tổng học viên" value={studentCount.toLocaleString("vi-VN")} detail="+12,8% so với tháng trước" icon={<GroupsRounded />} tone="green" />
        <StatCard label="Doanh thu tháng này" value={formatCurrency(revenue)} detail="+8,2% so với tháng trước" icon={<AttachMoneyRounded />} tone="blue" />
        <StatCard label="Đánh giá trung bình" value="4,8 / 5" detail="Từ 326 lượt đánh giá" icon={<StarRounded />} tone="orange" />
      </div>

      <div className={styles.dashboardGrid}>
        <section className={styles.panel}>
          <PanelTitle title="Doanh thu của bạn" subtitle="Hiệu suất 8 tháng gần nhất" action={<span className={styles.chartLegend}><i /> Doanh thu</span>} />
          <RevenueBars values={[35, 54, 43, 68, 51, 82, 72, 94]} />
          <div className={styles.chartSummary}>
            <span>Tổng doanh thu</span>
            <strong>{formatCurrency(revenue)}</strong>
            <span className={styles.growth}><TrendingUpRounded /> 8,2%</span>
          </div>
        </section>
        <section className={styles.panel}>
          <PanelTitle title="Hoạt động gần đây" subtitle="Cập nhật mới nhất từ khóa học" />
          <div className={styles.activityList}>
            <ActivityItem initials="MA" title="Nguyễn Minh Anh" detail="đã đăng ký khóa học React" time="12 phút trước" tone="lavender" />
            <ActivityItem initials="HB" title="Hoàng Bảo" detail="đã hoàn thành một chương học" time="1 giờ trước" tone="mint" />
            <ActivityItem initials="TH" title="Thu Hà" detail="đã để lại đánh giá 5 sao" time="3 giờ trước" tone="peach" />
          </div>
        </section>
      </div>

      <section className={styles.panel}>
        <PanelTitle
          title="Khóa học của bạn"
          subtitle="Tình trạng và hiệu suất gần đây"
          action={<Link className={styles.textLink} href="/instructor/courses">Xem tất cả <span>→</span></Link>}
        />
        <TableFrame>
          <thead><tr><th>TÊN KHÓA HỌC</th><th>HỌC VIÊN</th><th>ĐÁNH GIÁ</th><th>DOANH THU</th><th>TRẠNG THÁI</th></tr></thead>
          <tbody>
            {courses.slice(0, 4).map((course) => (
              <tr key={course.id}>
                <td><strong className={styles.courseTitleCell}>{course.title}</strong><small>{course.category} · {course.lessons} bài học</small></td>
                <td>{course.students.toLocaleString("vi-VN")}</td>
                <td><span className={styles.ratingCell}><StarRounded /> {course.rating || "—"}</span></td>
                <td>{formatCurrency(course.revenue)}</td>
                <td><StatusTag value={course.status} /></td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function ActivityItem({
  initials,
  title,
  detail,
  time,
  tone,
}: {
  initials: string;
  title: string;
  detail: string;
  time: string;
  tone: string;
}) {
  return (
    <div className={styles.activityItem}>
      <span className={`${styles.activityAvatar} ${styles[tone]}`}>{initials}</span>
      <p><strong>{title}</strong> {detail}<small>{time}</small></p>
    </div>
  );
}

function InstructorCourses() {
  const { data, setData } = useManagementData();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Tất cả trạng thái");
  const [notice, setNotice] = useState("");
  const courses = useMemo(
    () => data.courses.filter((course) => {
      const matchesQuery = `${course.title} ${course.category}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi"));
      return matchesQuery && (status === "Tất cả trạng thái" || course.status === status);
    }),
    [data.courses, query, status],
  );

  function deleteCourse(course: Course) {
    if (!window.confirm(`Xóa khóa học "${course.title}"?`)) return;
    setData((current) => ({ ...current, courses: current.courses.filter((item) => item.id !== course.id) }));
    setNotice("Đã xóa khóa học.");
  }

  function submitCourse(courseId: string) {
    setData((current) => ({
      ...current,
      courses: current.courses.map((course) => course.id === courseId ? { ...course, status: "Chờ duyệt" } : course),
    }));
    setNotice("Khóa học đã được gửi để quản trị viên xét duyệt.");
  }

  return (
    <div className={styles.page}>
      <PageIntro
        title="Quản lý khóa học"
        description="Tạo nội dung mới, cập nhật chương trình và theo dõi trạng thái xét duyệt."
        action={<Button className={styles.primaryButton} component={Link} href="/instructor/courses/create" startIcon={<AddRounded />}>Thêm khóa học</Button>}
      />
      {notice && <Notice>{notice}</Notice>}
      <section className={styles.panel}>
        <div className={styles.listToolbar}>
          <SearchBox value={query} onChange={setQuery} placeholder="Tìm khóa học..." />
          <TextField select size="small" value={status} onChange={(event) => setStatus(event.target.value)} className={styles.selectField} aria-label="Lọc trạng thái">
            {["Tất cả trạng thái", "Bản nháp", "Chờ duyệt", "Đã duyệt", "Từ chối", "Ngừng bán"].map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
          </TextField>
        </div>
        <TableFrame>
          <thead><tr><th>KHÓA HỌC</th><th>GIÁ</th><th>HỌC VIÊN</th><th>CẬP NHẬT</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
          <tbody>
            {courses.map((course) => (
              <tr key={course.id}>
                <td><strong className={styles.courseTitleCell}>{course.title}</strong><small>{course.category} · {course.lessons} bài học</small></td>
                <td>{formatCurrency(course.price)}</td>
                <td>{course.students.toLocaleString("vi-VN")}</td>
                <td>{course.updatedAt}</td>
                <td><StatusTag value={course.status} /></td>
                <td>
                  <div className={styles.rowActions}>
                    <Button className={styles.iconAction} component={Link} href={`/instructor/courses/${course.id}/edit`} aria-label={`Sửa ${course.title}`}><EditRounded /></Button>
                    {course.status === "Bản nháp" && <Button className={styles.smallAction} onClick={() => submitCourse(course.id)}>Gửi duyệt</Button>}
                    <Button className={`${styles.iconAction} ${styles.dangerIcon}`} onClick={() => deleteCourse(course)} aria-label={`Xóa ${course.title}`}><DeleteOutlineRounded /></Button>
                  </div>
                </td>
              </tr>
            ))}
            {courses.length === 0 && <tr><td className={styles.emptyCell} colSpan={6}>Không tìm thấy khóa học phù hợp.</td></tr>}
          </tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function CourseEditor({ courseId }: { courseId?: string }) {
  const { data } = useManagementData();
  const course = data.courses.find((item) => item.id === courseId);

  if (courseId && !course) {
    return (
      <div className={styles.page}>
        <PageIntro title="Không tìm thấy khóa học" description="Khóa học có thể đã bị xóa hoặc không còn khả dụng." />
        <Button className={styles.secondaryButton} component={Link} href="/instructor/courses">Quay lại danh sách</Button>
      </div>
    );
  }

  return <CourseEditorForm course={course} key={courseId ?? "new-course"} />;
}

function CourseEditorForm({ course }: { course?: Course }) {
  const router = useRouter();
  const { data, setData } = useManagementData();
  const editing = Boolean(course);
  const [title, setTitle] = useState(course?.title ?? "");
  const [category, setCategory] = useState(course?.category ?? "");
  const [price, setPrice] = useState(String(course?.price ?? 499000));
  const [shortDescription, setShortDescription] = useState(course?.shortDescription ?? "");
  const [description, setDescription] = useState(course?.description ?? "");
  const [chapters, setChapters] = useState<Course["chapters"]>(course?.chapters ?? []);
  const [error, setError] = useState("");

  function addChapter() {
    setChapters((current) => [...current, { id: crypto.randomUUID(), title: "", lessons: [] }]);
  }

  function moveChapter(chapterId: string, offset: number) {
    setChapters((current) => {
      const currentIndex = current.findIndex((chapter) => chapter.id === chapterId);
      const nextIndex = currentIndex + offset;
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= current.length) {
        return current;
      }
      const reordered = [...current];
      [reordered[currentIndex], reordered[nextIndex]] = [reordered[nextIndex], reordered[currentIndex]];
      return reordered;
    });
  }

  function updateChapter(chapterId: string, update: Partial<Course["chapters"][number]>) {
    setChapters((current) => current.map((chapter) => chapter.id === chapterId ? { ...chapter, ...update } : chapter));
  }

  function addLesson(chapterId: string) {
    const lesson: LessonContent = {
      id: crypto.randomUUID(),
      title: "",
      type: "Video",
      content: "",
    };
    const chapter = chapters.find((item) => item.id === chapterId);
    if (!chapter) {
      setError("Không tìm thấy chương cần thêm bài học.");
      return;
    }
    updateChapter(chapterId, { lessons: [...chapter.lessons, lesson] });
  }

  function updateLesson(chapterId: string, lessonId: string, update: Partial<LessonContent>) {
    const chapter = chapters.find((item) => item.id === chapterId);
    if (!chapter) {
      setError("Không tìm thấy chương cần cập nhật.");
      return;
    }
    updateChapter(chapterId, {
      lessons: chapter.lessons.map((lesson) => lesson.id === lessonId ? { ...lesson, ...update } : lesson),
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const shouldSubmitForReview =
      submitter instanceof HTMLButtonElement && submitter.value === "submit";
    const intent = shouldSubmitForReview ? "Chờ duyệt" : course?.status ?? "Bản nháp";
    const lessonCount = chapters.reduce((total, chapter) => total + chapter.lessons.length, 0);
    const nextCourse: Course = {
      id: course?.id ?? `course-${crypto.randomUUID()}`,
      title: title.trim(),
      category,
      students: course?.students ?? 0,
      price: Number(price),
      status: intent as CourseStatus,
      updatedAt: new Intl.DateTimeFormat("vi-VN").format(new Date()),
      rating: course?.rating ?? 0,
      lessons: lessonCount,
      revenue: course?.revenue ?? 0,
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      chapters: chapters.map((chapter) => ({
        ...chapter,
        title: chapter.title.trim(),
        lessons: chapter.lessons.map((lesson) => ({ ...lesson, title: lesson.title.trim() })),
      })),
    };

    if (course) {
      setData((current) => ({
        ...current,
        courses: current.courses.map((item) => item.id === course.id ? nextCourse : item),
      }));
    } else {
      setData((current) => ({ ...current, courses: [nextCourse, ...current.courses] }));
    }
    router.push("/instructor/courses");
  }

  return (
    <div className={styles.page}>
      <PageIntro
        title={editing ? "Chỉnh sửa khóa học" : "Tạo khóa học mới"}
        description="Bổ sung thông tin, cấu trúc chương và nội dung bài học."
        action={<Button className={styles.backButton} component={Link} href="/instructor/courses">← Danh sách khóa học</Button>}
      />
      {error && <div className={styles.formError} role="alert">{error}</div>}
      <form className={styles.editorForm} onSubmit={handleSubmit}>
        <section className={styles.panel}>
          <PanelTitle title="Thông tin cơ bản" subtitle="Giới thiệu khóa học với học viên." />
          <div className={styles.formGrid}>
            <TextField className={styles.formFull} label="Tên khóa học" required value={title} onChange={(event) => setTitle(event.target.value)} />
            <TextField select label="Danh mục" required value={category} onChange={(event) => setCategory(event.target.value)}>
              <MenuItem value="" disabled>Chọn danh mục</MenuItem>
              {data.categories.map((item) => <MenuItem key={item.id} value={item.name}>{item.name}</MenuItem>)}
            </TextField>
            <TextField label="Giá khóa học (VND)" required type="number" slotProps={{ htmlInput: { min: 0 } }} value={price} onChange={(event) => setPrice(event.target.value)} />
            <TextField className={styles.formFull} label="Mô tả ngắn" required slotProps={{ htmlInput: { maxLength: 180 } }} value={shortDescription} onChange={(event) => setShortDescription(event.target.value)} helperText={`${shortDescription.length}/180 ký tự`} />
            <TextField className={styles.formFull} label="Mô tả chi tiết" required multiline minRows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
        </section>

        <section className={styles.panel}>
          <PanelTitle
            title="Nội dung chương trình"
            subtitle="Tạo chương, sau đó thêm video, tài liệu hoặc bài học dạng văn bản."
            action={<Button className={styles.secondaryButton} onClick={addChapter} startIcon={<AddRounded />} type="button">Thêm chương</Button>}
          />
          {chapters.length === 0 ? (
            <div className={styles.curriculumEmpty}>
              <MenuBookRounded />
              <strong>Chưa có chương học</strong>
              <span>Thêm chương đầu tiên để bắt đầu xây dựng nội dung.</span>
            </div>
          ) : (
            <div className={styles.chapterList}>
              {chapters.map((chapter, chapterIndex) => (
                <article className={styles.chapterCard} key={chapter.id}>
                  <div className={styles.chapterHeading}>
                    <span className={styles.chapterNumber}>{String(chapterIndex + 1).padStart(2, "0")}</span>
                    <TextField
                      label={`Tên chương ${chapterIndex + 1}`}
                      required
                      size="small"
                      value={chapter.title}
                      onChange={(event) => updateChapter(chapter.id, { title: event.target.value })}
                    />
                    <div className={styles.chapterOrderActions}>
                      <Button
                        className={styles.iconAction}
                        disabled={chapterIndex === 0}
                        type="button"
                        onClick={() => moveChapter(chapter.id, -1)}
                        aria-label={`Di chuyển chương ${chapterIndex + 1} lên`}
                      >
                        <ArrowUpwardRounded />
                      </Button>
                      <Button
                        className={styles.iconAction}
                        disabled={chapterIndex === chapters.length - 1}
                        type="button"
                        onClick={() => moveChapter(chapter.id, 1)}
                        aria-label={`Di chuyển chương ${chapterIndex + 1} xuống`}
                      >
                        <ArrowDownwardRounded />
                      </Button>
                    </div>
                    <Button
                      className={`${styles.iconAction} ${styles.dangerIcon}`}
                      type="button"
                      onClick={() => setChapters((current) => current.filter((item) => item.id !== chapter.id))}
                      aria-label={`Xóa chương ${chapterIndex + 1}`}
                    >
                      <DeleteOutlineRounded />
                    </Button>
                  </div>
                  {chapter.lessons.map((lesson, lessonIndex) => (
                    <div className={styles.lessonEditor} key={lesson.id}>
                      <span className={styles.lessonNumber}>{lessonIndex + 1}</span>
                      <TextField
                        label="Tên bài học"
                        required
                        size="small"
                        value={lesson.title}
                        onChange={(event) => updateLesson(chapter.id, lesson.id, { title: event.target.value })}
                      />
                      <TextField
                        label="Loại nội dung"
                        select
                        size="small"
                        value={lesson.type}
                        onChange={(event) => updateLesson(chapter.id, lesson.id, { type: event.target.value as LessonContent["type"] })}
                      >
                        <MenuItem value="Video"><VideoLibraryRounded /> Video</MenuItem>
                        <MenuItem value="Tài liệu"><DescriptionRounded /> Tài liệu</MenuItem>
                        <MenuItem value="Văn bản"><TextSnippetRounded /> Văn bản</MenuItem>
                      </TextField>
                      <TextField
                        label={lesson.type === "Văn bản" ? "Nội dung văn bản" : "Đường dẫn nội dung"}
                        multiline={lesson.type === "Văn bản"}
                        minRows={lesson.type === "Văn bản" ? 2 : undefined}
                        size="small"
                        value={lesson.content}
                        onChange={(event) => updateLesson(chapter.id, lesson.id, { content: event.target.value })}
                      />
                      <Button
                        className={`${styles.iconAction} ${styles.dangerIcon}`}
                        type="button"
                        onClick={() => updateChapter(chapter.id, { lessons: chapter.lessons.filter((item) => item.id !== lesson.id) })}
                        aria-label={`Xóa bài học ${lesson.title || lessonIndex + 1}`}
                      >
                        <DeleteOutlineRounded />
                      </Button>
                    </div>
                  ))}
                  <Button className={styles.addLessonButton} onClick={() => addLesson(chapter.id)} startIcon={<AddRounded />} type="button">Thêm bài học</Button>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className={styles.formFooter}>
          <Button className={styles.backButton} component={Link} href="/instructor/courses">Hủy</Button>
          <div>
            <Button className={styles.secondaryButton} type="submit" name="intent" value="draft">Lưu bản nháp</Button>
            <Button className={styles.primaryButton} type="submit" name="intent" value="submit">Gửi Admin xét duyệt</Button>
          </div>
        </div>
      </form>
    </div>
  );
}

function InstructorStudents() {
  const { data } = useManagementData();
  const [query, setQuery] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("Tất cả khóa học");
  const students = data.students.filter((student) => {
    const matchesText = `${student.name} ${student.email}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi"));
    return matchesText && (selectedCourse === "Tất cả khóa học" || student.course === selectedCourse);
  });

  return (
    <div className={styles.page}>
      <PageIntro title="Học viên của tôi" description="Theo dõi danh sách đăng ký và tiến độ học tập của học viên." />
      <div className={styles.statGrid}>
        <StatCard label="Tổng học viên" value={data.students.length.toLocaleString("vi-VN")} detail="Trên các khóa học của bạn" icon={<GroupsRounded />} />
        <StatCard label="Đang học" value={`${data.students.filter((student) => student.progress < 100).length}`} detail="Có hoạt động gần đây" icon={<PlayCircleOutlineRounded />} tone="blue" />
        <StatCard label="Hoàn thành" value={`${data.students.filter((student) => student.progress === 100).length}`} detail="Đã hoàn thành khóa học" icon={<CheckRounded />} tone="green" />
      </div>
      <section className={styles.panel}>
        <div className={styles.listToolbar}>
          <SearchBox value={query} onChange={setQuery} placeholder="Tìm học viên..." />
          <TextField select size="small" value={selectedCourse} onChange={(event) => setSelectedCourse(event.target.value)} className={styles.selectField} aria-label="Lọc khóa học">
            <MenuItem value="Tất cả khóa học">Tất cả khóa học</MenuItem>
            {[...new Set(data.students.map((student) => student.course))].map((course) => <MenuItem key={course} value={course}>{course}</MenuItem>)}
          </TextField>
        </div>
        <TableFrame>
          <thead><tr><th>HỌC VIÊN</th><th>KHÓA HỌC</th><th>TIẾN ĐỘ</th><th>HOẠT ĐỘNG GẦN NHẤT</th><th>TRẠNG THÁI</th></tr></thead>
          <tbody>{students.map((student) => <StudentRow key={student.id} student={student} />)}
            {students.length === 0 && <tr><td className={styles.emptyCell} colSpan={5}>Không có học viên phù hợp.</td></tr>}
          </tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function StudentRow({ student }: { student: Student }) {
  return (
    <tr>
      <td><strong>{student.name}</strong><small>{student.email}</small></td>
      <td>{student.course}</td>
      <td><div className={styles.progressCell}><div><span style={{ width: `${student.progress}%` }} /></div><small>{student.progress}%</small></div></td>
      <td>{student.lastActive}</td>
      <td><StatusTag value={student.progress === 100 ? "Hoàn thành" : "Đang học"} /></td>
    </tr>
  );
}

function InstructorEarnings() {
  const { data } = useManagementData();
  const revenue = data.courses.reduce((total, course) => total + course.revenue, 0);
  const commission = Math.round(revenue * data.commission / 100);
  const net = revenue - commission;
  return (
    <div className={styles.page}>
      <PageIntro title="Doanh thu giảng viên" description="Theo dõi doanh thu khóa học, hoa hồng nền tảng và thu nhập thực nhận." action={<Button className={styles.secondaryButton} startIcon={<FileDownloadRounded />} onClick={() => downloadCsv("doanh-thu-giang-vien.csv", [["Khóa học", "Doanh thu", "Hoa hồng", "Thực nhận"], ...data.courses.map((course) => [course.title, course.revenue, Math.round(course.revenue * data.commission / 100), Math.round(course.revenue * (100 - data.commission) / 100)])])}>Xuất báo cáo</Button>} />
      <div className={styles.statGrid}>
        <StatCard label="Tổng doanh thu" value={formatCurrency(revenue)} detail="+8,2% trong tháng này" icon={<AttachMoneyRounded />} />
        <StatCard label="Hoa hồng nền tảng" value={formatCurrency(commission)} detail={`${data.commission}% tỷ lệ hiện tại`} icon={<PaymentsRounded />} tone="orange" />
        <StatCard label="Thu nhập thực nhận" value={formatCurrency(net)} detail="Sau khi trừ hoa hồng" icon={<AccountBalanceWalletRounded />} tone="green" />
      </div>
      <div className={styles.dashboardGrid}>
        <section className={styles.panel}><PanelTitle title="Xu hướng doanh thu" subtitle="Thống kê trong 8 tháng gần nhất" /><RevenueBars values={[34, 50, 42, 63, 52, 73, 68, 92]} /></section>
        <section className={styles.panel}>
          <PanelTitle title="Tóm tắt thanh toán" subtitle="Phân bổ doanh thu hiện tại" />
          <div className={styles.earningBreakdown}>
            <div><span>Doanh thu gốc</span><strong>{formatCurrency(revenue)}</strong></div>
            <div><span>Hoa hồng ({data.commission}%)</span><strong className={styles.negativeAmount}>− {formatCurrency(commission)}</strong></div>
            <div className={styles.breakdownTotal}><span>Thực nhận</span><strong>{formatCurrency(net)}</strong></div>
            <p>Thanh toán tiếp theo dự kiến vào ngày 05/06/2026.</p>
          </div>
        </section>
      </div>
      <section className={styles.panel}>
        <PanelTitle title="Doanh thu theo khóa học" subtitle="Phân tích hiệu quả từng khóa học" />
        <TableFrame><thead><tr><th>KHÓA HỌC</th><th>HỌC VIÊN</th><th>DOANH THU GỐC</th><th>HOA HỒNG</th><th>THỰC NHẬN</th></tr></thead>
          <tbody>{data.courses.map((course) => <tr key={course.id}><td><strong className={styles.courseTitleCell}>{course.title}</strong><small>{course.category}</small></td><td>{course.students.toLocaleString("vi-VN")}</td><td>{formatCurrency(course.revenue)}</td><td>{formatCurrency(Math.round(course.revenue * data.commission / 100))}</td><td><strong>{formatCurrency(Math.round(course.revenue * (100 - data.commission) / 100))}</strong></td></tr>)}</tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function AdminDashboard() {
  const { data } = useManagementData();
  const revenue = data.orders.filter((order) => order.status === "Đã thanh toán").reduce((total, order) => total + order.amount, 0);
  const pendingCourses = data.courses.filter((course) => course.status === "Chờ duyệt").length;
  const pendingRefunds = data.refunds.filter((refund) => refund.status === "Chờ duyệt").length;
  return (
    <div className={styles.page}>
      <PageIntro title="Tổng quan nền tảng" description="Xin chào, đây là tình hình hoạt động mới nhất của hệ thống." />
      <div className={styles.statGrid}>
        <StatCard label="Tổng người dùng" value={(data.users.length + 12480).toLocaleString("vi-VN")} detail="+14,6% so với tháng trước" icon={<GroupsRounded />} />
        <StatCard label="Khóa học" value={(data.courses.length + 186).toLocaleString("vi-VN")} detail={`${pendingCourses} khóa học chờ duyệt`} icon={<MenuBookRounded />} tone="blue" />
        <StatCard label="Doanh thu tháng" value={formatCurrency(revenue + 428650000)} detail="+10,4% so với tháng trước" icon={<AttachMoneyRounded />} tone="green" />
        <StatCard label="Yêu cầu hoàn tiền" value={`${pendingRefunds}`} detail="Cần được xử lý" icon={<SyncAltRounded />} tone="orange" />
      </div>
      <div className={styles.dashboardGrid}>
        <section className={styles.panel}>
          <PanelTitle title="Tăng trưởng doanh thu" subtitle="Doanh thu nền tảng trong 8 tháng gần nhất" action={<span className={styles.chartLegend}><i /> Doanh thu</span>} />
          <RevenueBars values={[30, 45, 37, 61, 58, 76, 69, 96]} />
        </section>
        <section className={styles.panel}>
          <PanelTitle title="Cần xử lý" subtitle="Các công việc đang chờ bạn" />
          <div className={styles.taskList}>
            <TaskLink href="/admin/courses" icon={<VideoLibraryRounded />} title="Duyệt khóa học" count={pendingCourses} tone="purple" />
            <TaskLink href="/admin/refunds" icon={<SyncAltRounded />} title="Yêu cầu hoàn tiền" count={pendingRefunds} tone="orange" />
            <TaskLink href="/admin/reviews" icon={<RateReviewRounded />} title="Đánh giá cần xem" count={data.reviews.filter((review) => !review.visible).length} tone="blue" />
          </div>
        </section>
      </div>
      <section className={styles.panel}>
        <PanelTitle title="Đơn hàng mới nhất" subtitle="Các giao dịch gần đây trên nền tảng" action={<Link className={styles.textLink} href="/admin/orders">Tất cả đơn hàng →</Link>} />
        <OrderTable orders={data.orders.slice(0, 4)} />
      </section>
    </div>
  );
}

function TaskLink({ href, icon, title, count, tone }: { href: string; icon: ReactNode; title: string; count: number; tone: string }) {
  return (
    <Link className={styles.taskItem} href={href}>
      <span className={`${styles.taskIcon} ${styles[tone]}`}>{icon}</span>
      <strong>{title}</strong>
      <span className={styles.taskCount}>{count}</span>
      <span className={styles.taskArrow}>→</span>
    </Link>
  );
}

function AdminUsers() {
  const { data, setData } = useManagementData();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("Tất cả vai trò");
  const [notice, setNotice] = useState("");
  const users = data.users.filter((user) => {
    const matches = `${user.name} ${user.email}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi"));
    return matches && (role === "Tất cả vai trò" || user.role === role);
  });
  function toggleStatus(user: User) {
    const nextStatus = user.status === "Hoạt động" ? "Bị khóa" : "Hoạt động";
    setData((current) => ({ ...current, users: current.users.map((item) => item.id === user.id ? { ...item, status: nextStatus } : item) }));
    setNotice(`Đã ${nextStatus === "Bị khóa" ? "khóa" : "mở khóa"} tài khoản ${user.name}.`);
  }
  return (
    <div className={styles.page}>
      <PageIntro title="Quản lý người dùng" description="Tra cứu tài khoản, phân quyền và kiểm soát trạng thái người dùng." />
      {notice && <Notice>{notice}</Notice>}
      <div className={styles.statGrid}>
        <StatCard label="Tổng người dùng" value={(data.users.length + 12480).toLocaleString("vi-VN")} detail="Tất cả tài khoản" icon={<GroupsRounded />} />
        <StatCard label="Học viên" value="11.842" detail="94,8% tổng tài khoản" icon={<PeopleAltRounded />} tone="blue" />
        <StatCard label="Giảng viên" value="642" detail="5,1% tổng tài khoản" icon={<VideoLibraryRounded />} tone="green" />
        <StatCard label="Đang bị khóa" value={`${data.users.filter((user) => user.status === "Bị khóa").length}`} detail="Tài khoản cần xem xét" icon={<PersonOffRounded />} tone="orange" />
      </div>
      <section className={styles.panel}>
        <div className={styles.listToolbar}>
          <SearchBox value={query} onChange={setQuery} placeholder="Tìm theo tên hoặc email..." />
          <TextField select size="small" value={role} onChange={(event) => setRole(event.target.value)} className={styles.selectField} aria-label="Lọc vai trò">
            {["Tất cả vai trò", "Học viên", "Giảng viên", "Quản trị viên"].map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
          </TextField>
        </div>
        <TableFrame><thead><tr><th>NGƯỜI DÙNG</th><th>VAI TRÒ</th><th>NGÀY THAM GIA</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
          <tbody>{users.map((user) => <tr key={user.id}><td><strong>{user.name}</strong><small>{user.email}</small></td><td>{user.role}</td><td>{user.joinedAt}</td><td><StatusTag value={user.status} /></td><td><Button className={user.status === "Hoạt động" ? styles.smallDanger : styles.smallAction} onClick={() => toggleStatus(user)}>{user.status === "Hoạt động" ? "Khóa tài khoản" : "Mở khóa"}</Button></td></tr>)}
            {users.length === 0 && <tr><td className={styles.emptyCell} colSpan={5}>Không tìm thấy người dùng.</td></tr>}</tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function AdminCategories() {
  const { data, setData } = useManagementData();
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = name.trim();
    if (!normalizedName) return;
    if (data.categories.some((item) => item.id !== editingId && item.name.toLocaleLowerCase("vi") === normalizedName.toLocaleLowerCase("vi"))) {
      setNotice("Danh mục này đã tồn tại.");
      return;
    }
    const slug = slugify(normalizedName);
    if (editingId) {
      setData((current) => ({ ...current, categories: current.categories.map((item) => item.id === editingId ? { ...item, name: normalizedName, slug } : item) }));
      setNotice(`Đã cập nhật danh mục ${normalizedName}.`);
    } else {
      setData((current) => ({ ...current, categories: [{ id: `cat-${crypto.randomUUID()}`, name: normalizedName, slug, courses: 0 }, ...current.categories] }));
      setNotice(`Đã thêm danh mục ${normalizedName}.`);
    }
    setName("");
    setEditingId(null);
  }
  function startEditing(category: Category) {
    setEditingId(category.id);
    setName(category.name);
    setNotice("");
  }
  function deleteCategory(category: Category) {
    if (category.courses > 0) {
      setNotice("Không thể xóa danh mục đang có khóa học.");
      return;
    }
    if (!window.confirm(`Xóa danh mục "${category.name}"?`)) return;
    setData((current) => ({ ...current, categories: current.categories.filter((item) => item.id !== category.id) }));
    setNotice("Đã xóa danh mục.");
  }
  return (
    <div className={styles.page}>
      <PageIntro title="Quản lý danh mục" description="Tổ chức nội dung khóa học để học viên dễ dàng khám phá." />
      {notice && <Notice>{notice}</Notice>}
      <section className={styles.panel}>
        <PanelTitle title={editingId ? "Chỉnh sửa danh mục" : "Thêm danh mục mới"} subtitle="Tên danh mục sẽ được dùng làm đường dẫn thân thiện." />
        <form className={styles.inlineForm} onSubmit={addCategory}>
          <TextField label="Tên danh mục" required size="small" value={name} onChange={(event) => setName(event.target.value)} />
          <Button className={styles.primaryButton} startIcon={editingId ? <EditRounded /> : <AddRounded />} type="submit">{editingId ? "Lưu thay đổi" : "Thêm danh mục"}</Button>
          {editingId && <Button className={styles.backButton} onClick={() => { setEditingId(null); setName(""); }} type="button">Hủy</Button>}
        </form>
      </section>
      <section className={styles.panel}>
        <PanelTitle title="Danh mục hiện có" subtitle={`${data.categories.length} danh mục`} />
        <TableFrame><thead><tr><th>TÊN DANH MỤC</th><th>ĐƯỜNG DẪN</th><th>SỐ KHÓA HỌC</th><th>THAO TÁC</th></tr></thead>
          <tbody>{data.categories.map((category) => <tr key={category.id}><td><strong>{category.name}</strong></td><td><code>/{category.slug}</code></td><td>{category.courses}</td><td><div className={styles.rowActions}><Button className={styles.iconAction} onClick={() => startEditing(category)} aria-label={`Sửa ${category.name}`}><EditRounded /></Button><Button className={`${styles.iconAction} ${styles.dangerIcon}`} onClick={() => deleteCategory(category)} aria-label={`Xóa ${category.name}`}><DeleteOutlineRounded /></Button></div></td></tr>)}</tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function AdminCourses() {
  const { data, setData } = useManagementData();
  const [notice, setNotice] = useState("");
  const pendingCourses = data.courses.filter((course) => course.status === "Chờ duyệt");
  function setCourseStatus(courseId: string, status: CourseStatus) {
    setData((current) => ({ ...current, courses: current.courses.map((course) => course.id === courseId ? { ...course, status } : course) }));
    setNotice(status === "Đã duyệt" ? "Khóa học đã được phê duyệt." : "Khóa học đã bị từ chối.");
  }
  return (
    <div className={styles.page}>
      <PageIntro title="Duyệt khóa học" description="Xem nội dung gửi lên và quyết định phê duyệt trước khi xuất bản." />
      {notice && <Notice>{notice}</Notice>}
      <div className={styles.statGrid}>
        <StatCard label="Chờ xét duyệt" value={`${pendingCourses.length}`} detail="Cần phản hồi" icon={<VideoLibraryRounded />} tone="orange" />
        <StatCard label="Đã xuất bản" value={`${data.courses.filter((course) => course.status === "Đã duyệt").length}`} detail="Đang hiển thị cho học viên" icon={<CheckRounded />} tone="green" />
        <StatCard label="Bản nháp" value={`${data.courses.filter((course) => course.status === "Bản nháp").length}`} detail="Chưa gửi xét duyệt" icon={<MenuBookRounded />} tone="blue" />
      </div>
      <section className={styles.panel}>
        <PanelTitle title="Khóa học chờ duyệt" subtitle="Kiểm tra mô tả, danh mục và nội dung khóa học." />
        <TableFrame><thead><tr><th>KHÓA HỌC</th><th>GIẢNG VIÊN</th><th>GIÁ</th><th>BÀI HỌC</th><th>NGÀY GỬI</th><th>THAO TÁC</th></tr></thead>
          <tbody>{pendingCourses.map((course) => <tr key={course.id}><td><strong className={styles.courseTitleCell}>{course.title}</strong><small>{course.category} · {course.shortDescription}</small></td><td>Nguyễn An</td><td>{formatCurrency(course.price)}</td><td>{course.lessons}</td><td>{course.updatedAt}</td><td><div className={styles.rowActions}><Button className={styles.approveButton} startIcon={<CheckRounded />} onClick={() => setCourseStatus(course.id, "Đã duyệt")}>Duyệt</Button><Button className={styles.rejectButton} startIcon={<CloseRounded />} onClick={() => setCourseStatus(course.id, "Từ chối")}>Từ chối</Button></div></td></tr>)}
            {pendingCourses.length === 0 && <tr><td className={styles.emptyCell} colSpan={6}>Không có khóa học nào đang chờ xét duyệt.</td></tr>}</tbody>
        </TableFrame>
      </section>
      <section className={styles.panel}>
        <PanelTitle title="Tất cả khóa học" subtitle="Trạng thái hiện tại trên nền tảng" />
        <TableFrame><thead><tr><th>TÊN KHÓA HỌC</th><th>DANH MỤC</th><th>HỌC VIÊN</th><th>TRẠNG THÁI</th></tr></thead>
          <tbody>{data.courses.map((course) => <tr key={course.id}><td><strong>{course.title}</strong><small>{course.lessons} bài học</small></td><td>{course.category}</td><td>{course.students.toLocaleString("vi-VN")}</td><td><StatusTag value={course.status} /></td></tr>)}</tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function AdminOrders() {
  const { data } = useManagementData();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Tất cả trạng thái");
  const orders = data.orders.filter((order) => {
    const matches = `${order.id} ${order.customer} ${order.email} ${order.course}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi"));
    return matches && (status === "Tất cả trạng thái" || order.status === status);
  });
  const paid = data.orders.filter((order) => order.status === "Đã thanh toán").reduce((total, order) => total + order.amount, 0);
  return (
    <div className={styles.page}>
      <PageIntro title="Quản lý đơn hàng" description="Tra cứu giao dịch, số tiền thanh toán và trạng thái đơn hàng." action={<Button className={styles.secondaryButton} startIcon={<FileDownloadRounded />} onClick={() => downloadCsv("don-hang.csv", [["Mã đơn", "Khách hàng", "Email", "Khóa học", "Tổng tiền", "Trạng thái", "Ngày tạo"], ...data.orders.map(order => [order.id, order.customer, order.email, order.course, order.amount, order.status, order.date])])}>Xuất CSV</Button>} />
      <div className={styles.statGrid}>
        <StatCard label="Tổng đơn hàng" value={`${data.orders.length + 3284}`} detail="Tất cả giao dịch" icon={<ShoppingBagRounded />} />
        <StatCard label="Đã thanh toán" value={`${data.orders.filter((order) => order.status === "Đã thanh toán").length + 3120}`} detail="Đơn hàng thành công" icon={<CheckRounded />} tone="green" />
        <StatCard label="Doanh thu ghi nhận" value={formatCurrency(paid + 984560000)} detail="Từ đơn đã thanh toán" icon={<AttachMoneyRounded />} tone="blue" />
      </div>
      <section className={styles.panel}>
        <div className={styles.listToolbar}>
          <SearchBox value={query} onChange={setQuery} placeholder="Tìm mã đơn, khách hàng..." />
          <TextField select size="small" value={status} onChange={(event) => setStatus(event.target.value)} className={styles.selectField} aria-label="Lọc trạng thái đơn hàng">
            {["Tất cả trạng thái", "Đã thanh toán", "Chờ thanh toán", "Đã hoàn tiền", "Đã hủy"].map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
          </TextField>
        </div>
        <OrderTable orders={orders} />
      </section>
    </div>
  );
}

function OrderTable({ orders }: { orders: Order[] }) {
  return (
    <TableFrame><thead><tr><th>MÃ ĐƠN</th><th>KHÁCH HÀNG</th><th>KHÓA HỌC</th><th>TỔNG TIỀN</th><th>TRẠNG THÁI</th><th>NGÀY TẠO</th></tr></thead>
      <tbody>{orders.map((order) => <tr key={order.id}><td><strong>{order.id}</strong></td><td><strong>{order.customer}</strong><small>{order.email}</small></td><td>{order.course}</td><td>{formatCurrency(order.amount)}</td><td><StatusTag value={order.status} /></td><td>{order.date}</td></tr>)}
        {orders.length === 0 && <tr><td className={styles.emptyCell} colSpan={6}>Không tìm thấy đơn hàng.</td></tr>}</tbody>
    </TableFrame>
  );
}

function AdminCoupons() {
  const { data, setData } = useManagementData();
  const [code, setCode] = useState("");
  const [type, setType] = useState<Coupon["type"]>("Phần trăm");
  const [value, setValue] = useState("10");
  const [limit, setLimit] = useState("100");
  const [expiresAt, setExpiresAt] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  function addCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedCode = code.trim().toUpperCase();
    if (data.coupons.some((coupon) => coupon.id !== editingId && coupon.code === normalizedCode)) {
      setNotice("Mã giảm giá này đã tồn tại.");
      return;
    }
    const formattedExpiry = expiresAt.split("-").reverse().join("/");
    if (editingId) {
      setData((current) => ({
        ...current,
        coupons: current.coupons.map((coupon) => coupon.id === editingId
          ? { ...coupon, code: normalizedCode, type, value: Number(value), limit: Number(limit), expiresAt: formattedExpiry }
          : coupon),
      }));
      setNotice(`Đã cập nhật mã ${normalizedCode}.`);
    } else {
      const coupon: Coupon = {
        id: `coupon-${crypto.randomUUID()}`,
        code: normalizedCode,
        type,
        value: Number(value),
        uses: 0,
        limit: Number(limit),
        expiresAt: formattedExpiry,
        active: true,
      };
      setData((current) => ({ ...current, coupons: [coupon, ...current.coupons] }));
      setNotice(`Đã tạo mã ${normalizedCode}.`);
    }
    setCode("");
    setValue("10");
    setLimit("100");
    setExpiresAt("");
    setEditingId(null);
  }
  function startEditing(coupon: Coupon) {
    const [day, month, year] = coupon.expiresAt.split("/");
    setEditingId(coupon.id);
    setCode(coupon.code);
    setType(coupon.type);
    setValue(String(coupon.value));
    setLimit(String(coupon.limit));
    setExpiresAt(year && month && day ? `${year}-${month}-${day}` : "");
    setNotice("");
  }
  function toggleCoupon(couponId: string) {
    setData((current) => ({ ...current, coupons: current.coupons.map((coupon) => coupon.id === couponId ? { ...coupon, active: !coupon.active } : coupon) }));
  }
  function removeCoupon(coupon: Coupon) {
    if (!window.confirm(`Xóa mã giảm giá ${coupon.code}?`)) return;
    setData((current) => ({ ...current, coupons: current.coupons.filter((item) => item.id !== coupon.id) }));
    setNotice(`Đã xóa mã ${coupon.code}.`);
  }
  return (
    <div className={styles.page}>
      <PageIntro title="Mã giảm giá" description="Tạo ưu đãi, đặt giới hạn sử dụng và theo dõi hiệu quả chiến dịch." />
      {notice && <Notice>{notice}</Notice>}
      <section className={styles.panel}>
        <PanelTitle title={editingId ? "Chỉnh sửa mã giảm giá" : "Tạo mã giảm giá"} subtitle="Thiết lập thông tin khuyến mãi mới." />
        <form className={styles.couponForm} onSubmit={addCoupon}>
          <TextField label="Mã giảm giá" required value={code} onChange={(event) => setCode(event.target.value)} slotProps={{ htmlInput: { maxLength: 24 } }} />
          <TextField select label="Loại giảm giá" value={type} onChange={(event) => setType(event.target.value as Coupon["type"])}>
            <MenuItem value="Phần trăm">Phần trăm (%)</MenuItem><MenuItem value="Số tiền">Số tiền (VND)</MenuItem>
          </TextField>
          <TextField label={type === "Phần trăm" ? "Mức giảm (%)" : "Mức giảm (VND)"} required type="number" slotProps={{ htmlInput: { min: 1 } }} value={value} onChange={(event) => setValue(event.target.value)} />
          <TextField label="Số lượt tối đa" required type="number" slotProps={{ htmlInput: { min: 1 } }} value={limit} onChange={(event) => setLimit(event.target.value)} />
          <TextField label="Ngày hết hạn" required type="date" slotProps={{ inputLabel: { shrink: true } }} value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
          <div className={styles.couponFormActions}>
            <Button className={styles.primaryButton} startIcon={editingId ? <EditRounded /> : <AddRounded />} type="submit">{editingId ? "Lưu thay đổi" : "Tạo mã"}</Button>
            {editingId && <Button className={styles.backButton} onClick={() => { setEditingId(null); setCode(""); setExpiresAt(""); }} type="button">Hủy</Button>}
          </div>
        </form>
      </section>
      <section className={styles.panel}>
        <PanelTitle title="Danh sách mã giảm giá" subtitle={`${data.coupons.length} mã giảm giá`} />
        <TableFrame><thead><tr><th>MÃ</th><th>ƯU ĐÃI</th><th>LƯỢT DÙNG</th><th>HẾT HẠN</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
          <tbody>{data.coupons.map((coupon) => <tr key={coupon.id}><td><strong className={styles.couponCode}>{coupon.code}</strong></td><td>{coupon.type === "Phần trăm" ? `${coupon.value}%` : formatCurrency(coupon.value)}</td><td>{coupon.uses} / {coupon.limit}</td><td>{coupon.expiresAt}</td><td><StatusTag value={coupon.active ? "Hoạt động" : "Ngừng bán"} /></td><td><div className={styles.rowActions}><Button className={styles.iconAction} onClick={() => startEditing(coupon)} aria-label={`Sửa ${coupon.code}`}><EditRounded /></Button><Button className={styles.smallAction} onClick={() => toggleCoupon(coupon.id)}>{coupon.active ? "Tạm dừng" : "Kích hoạt"}</Button><Button className={`${styles.iconAction} ${styles.dangerIcon}`} onClick={() => removeCoupon(coupon)} aria-label={`Xóa ${coupon.code}`}><DeleteOutlineRounded /></Button></div></td></tr>)}</tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function AdminRefunds() {
  const { data, setData } = useManagementData();
  const [notice, setNotice] = useState("");
  function updateRefund(refundId: string, status: RefundRequest["status"]) {
    setData((current) => ({ ...current, refunds: current.refunds.map((refund) => refund.id === refundId ? { ...refund, status } : refund) }));
    setNotice(status === "Đã chấp nhận" ? "Đã chấp nhận yêu cầu hoàn tiền." : "Đã từ chối yêu cầu hoàn tiền.");
  }
  return (
    <div className={styles.page}>
      <PageIntro title="Yêu cầu hoàn tiền" description="Xem lý do, đối chiếu đơn hàng và xử lý yêu cầu hoàn tiền." />
      {notice && <Notice>{notice}</Notice>}
      <div className={styles.statGrid}>
        <StatCard label="Chờ duyệt" value={`${data.refunds.filter((refund) => refund.status === "Chờ duyệt").length}`} detail="Cần quyết định" icon={<SyncAltRounded />} tone="orange" />
        <StatCard label="Đã chấp nhận" value={`${data.refunds.filter((refund) => refund.status === "Đã chấp nhận").length}`} detail="Đang chờ xử lý thanh toán" icon={<CheckRounded />} tone="green" />
        <StatCard label="Tổng yêu cầu" value={`${data.refunds.length}`} detail="Trong hệ thống" icon={<ReceiptLongRounded />} tone="blue" />
      </div>
      <section className={styles.panel}>
        <PanelTitle title="Danh sách yêu cầu" subtitle="Chỉ chấp nhận khi yêu cầu đáp ứng chính sách hoàn tiền." />
        <TableFrame><thead><tr><th>MÃ YÊU CẦU</th><th>KHÁCH HÀNG</th><th>ĐƠN HÀNG / KHÓA HỌC</th><th>SỐ TIỀN</th><th>LÝ DO</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
          <tbody>{data.refunds.map((refund) => <tr key={refund.id}><td><strong>{refund.id}</strong><small>{refund.requestedAt}</small></td><td>{refund.customer}</td><td>{refund.orderId}<small>{refund.course}</small></td><td>{formatCurrency(refund.amount)}</td><td className={styles.reasonCell}>{refund.reason}</td><td><StatusTag value={refund.status} /></td><td>{refund.status === "Chờ duyệt" ? <div className={styles.rowActions}><Button className={styles.approveButton} onClick={() => updateRefund(refund.id, "Đã chấp nhận")}>Chấp nhận</Button><Button className={styles.rejectButton} onClick={() => updateRefund(refund.id, "Từ chối")}>Từ chối</Button></div> : <span className={styles.mutedText}>Đã xử lý</span>}</td></tr>)}</tbody>
        </TableFrame>
      </section>
    </div>
  );
}

function AdminReviews() {
  const { data, setData } = useManagementData();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const reviews = data.reviews.filter((review) => `${review.student} ${review.course} ${review.comment}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi")));
  function toggleReview(review: Review) {
    setData((current) => ({ ...current, reviews: current.reviews.map((item) => item.id === review.id ? { ...item, visible: !item.visible } : item) }));
    setNotice(review.visible ? "Đã ẩn đánh giá." : "Đã hiển thị đánh giá.");
  }
  return (
    <div className={styles.page}>
      <PageIntro title="Quản lý đánh giá" description="Kiểm duyệt nội dung và quản lý đánh giá khóa học trên nền tảng." />
      {notice && <Notice>{notice}</Notice>}
      <section className={styles.panel}>
        <div className={styles.listToolbar}><SearchBox value={query} onChange={setQuery} placeholder="Tìm đánh giá..." /><span className={styles.mutedText}>{data.reviews.filter((review) => !review.visible).length} đánh giá đang ẩn</span></div>
        <div className={styles.reviewList}>{reviews.map((review) => (
          <article className={styles.reviewCard} key={review.id}>
            <span className={styles.reviewAvatar}>{review.student.split(" ").slice(-1)[0].slice(0, 1)}</span>
            <div className={styles.reviewContent}>
              <div className={styles.reviewMeta}><strong>{review.student}</strong><span>{review.date}</span></div>
              <div className={styles.reviewRating}>{Array.from({ length: 5 }, (_, index) => <StarRounded className={index < review.rating ? styles.starFilled : styles.starEmpty} key={index} />)}</div>
              <p>{review.comment}</p>
              <small>Khóa học: {review.course}</small>
            </div>
            <div className={styles.reviewActions}>
              <StatusTag value={review.visible ? "Đã hiển thị" : "Đã ẩn"} />
              <Button className={styles.smallAction} startIcon={review.visible ? <VisibilityOffRounded /> : <VisibilityRounded />} onClick={() => toggleReview(review)}>{review.visible ? "Ẩn đánh giá" : "Hiển thị"}</Button>
            </div>
          </article>
        ))}
          {reviews.length === 0 && <div className={styles.emptyState}>Không tìm thấy đánh giá phù hợp.</div>}
        </div>
      </section>
    </div>
  );
}

function AdminReports() {
  const { data } = useManagementData();
  const [period, setPeriod] = useState("8 tháng gần nhất");
  const totalRevenue = data.orders.reduce((total, order) => order.status === "Đã thanh toán" ? total + order.amount : total, 0);
  function exportReport() {
    downloadCsv("bao-cao-hoat-dong.csv", [
      ["Chỉ số", "Giá trị"],
      ["Tổng người dùng", data.users.length + 12480],
      ["Tổng khóa học", data.courses.length + 186],
      ["Doanh thu giao dịch mẫu", totalRevenue],
      ["Yêu cầu hoàn tiền", data.refunds.length],
      ["Mã giảm giá", data.coupons.length],
    ]);
  }
  return (
    <div className={styles.page}>
      <PageIntro title="Báo cáo thống kê" description="Tổng hợp doanh thu và hoạt động để theo dõi sức khỏe nền tảng." action={<Button className={styles.secondaryButton} startIcon={<FileDownloadRounded />} onClick={exportReport}>Tải báo cáo CSV</Button>} />
      <div className={styles.listToolbar}><span className={styles.mutedText}>Khoảng thời gian</span><TextField select size="small" value={period} onChange={(event) => setPeriod(event.target.value)} className={styles.selectField} aria-label="Khoảng thời gian"><MenuItem value="30 ngày gần nhất">30 ngày gần nhất</MenuItem><MenuItem value="3 tháng gần nhất">3 tháng gần nhất</MenuItem><MenuItem value="8 tháng gần nhất">8 tháng gần nhất</MenuItem></TextField></div>
      <div className={styles.statGrid}>
        <StatCard label="Doanh thu" value={formatCurrency(totalRevenue + 428650000)} detail={`${period}`} icon={<AttachMoneyRounded />} />
        <StatCard label="Người dùng mới" value="1.284" detail="+14,6% so kỳ trước" icon={<GroupsRounded />} tone="blue" />
        <StatCard label="Khóa học mới" value="38" detail="+8 khóa học so kỳ trước" icon={<MenuBookRounded />} tone="green" />
        <StatCard label="Tỷ lệ hoàn tiền" value="2,4%" detail="Giảm 0,3% so kỳ trước" icon={<SyncAltRounded />} tone="orange" />
      </div>
      <div className={styles.dashboardGrid}>
        <section className={styles.panel}><PanelTitle title="Doanh thu nền tảng" subtitle={period} /><RevenueBars values={[28, 46, 40, 65, 53, 78, 70, 95]} /></section>
        <section className={styles.panel}>
          <PanelTitle title="Hoạt động hệ thống" subtitle="Tóm tắt các chỉ số chính" />
          <div className={styles.reportMetrics}>
            <MetricLine label="Tỷ lệ chuyển đổi" value="6,8%" trend="+0,8%" />
            <MetricLine label="Đánh giá trung bình" value="4,7 / 5" trend="+0,2" />
            <MetricLine label="Tỷ lệ hoàn thành khóa học" value="72%" trend="+3,1%" />
            <MetricLine label="Đơn hàng thành công" value="96,4%" trend="+1,4%" />
          </div>
        </section>
      </div>
      <section className={styles.panel}>
        <PanelTitle title="Hiệu suất theo danh mục" subtitle="Phân bổ khóa học và học viên" />
        <div className={styles.categoryMetrics}>{data.categories.slice(0, 4).map((category, index) => <div className={styles.categoryMetric} key={category.id}><span>{category.name}</span><div><i style={{ width: `${84 - index * 13}%` }} /></div><strong>{category.courses + 12 * (index + 1)} khóa học</strong></div>)}</div>
      </section>
    </div>
  );
}

function MetricLine({ label, value, trend }: { label: string; value: string; trend: string }) {
  return <div className={styles.metricLine}><span>{label}</span><strong>{value}</strong><small><TrendingUpRounded /> {trend}</small></div>;
}

function AdminSettings() {
  const { data, setData } = useManagementData();
  const [commission, setCommission] = useState(String(data.commission));
  const [notice, setNotice] = useState("");
  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(commission);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      setNotice("Tỷ lệ hoa hồng phải nằm trong khoảng 0–100%.");
      return;
    }
    setData((current) => ({ ...current, commission: value }));
    setNotice("Đã lưu cấu hình hoa hồng.");
  }
  return (
    <div className={styles.page}>
      <PageIntro title="Cài đặt hệ thống" description="Cấu hình các thông số vận hành chung cho nền tảng." />
      {notice && <Notice>{notice}</Notice>}
      <section className={styles.panel}>
        <PanelTitle title="Cấu hình hoa hồng" subtitle="Thiết lập tỷ lệ nền tảng khấu trừ trên mỗi giao dịch khóa học." />
        <form className={styles.settingsForm} onSubmit={saveSettings}>
          <div className={styles.commissionField}>
            <TextField label="Tỷ lệ hoa hồng nền tảng" type="number" required slotProps={{ htmlInput: { min: 0, max: 100, step: 0.5 } }} value={commission} onChange={(event) => setCommission(event.target.value)} />
            <span>%</span>
          </div>
          <p>Giảng viên nhận {Math.max(0, 100 - Number(commission || 0))}% doanh thu sau khi trừ hoa hồng nền tảng.</p>
          <Button className={styles.primaryButton} type="submit">Lưu thay đổi</Button>
        </form>
      </section>
      <section className={styles.panel}>
        <PanelTitle title="Thông tin nền tảng" subtitle="Các thông số hiển thị trên trang và trong email hệ thống." />
        <div className={styles.settingsRows}>
          <div><span>Tên nền tảng</span><strong>Udemy Learning</strong><small>Tên hiển thị của hệ thống</small></div>
          <div><span>Đơn vị tiền tệ</span><strong>VND — Việt Nam Đồng</strong><small>Đơn vị tiền tệ mặc định</small></div>
          <div><span>Ngôn ngữ mặc định</span><strong>Tiếng Việt</strong><small>Ngôn ngữ giao diện quản trị</small></div>
        </div>
      </section>
      <section className={styles.panel}>
        <PanelTitle title="Chính sách khóa học" subtitle="Quy trình xét duyệt nội dung trước khi xuất bản." />
        <div className={styles.policyNotice}><CheckRounded /><p><strong>Xét duyệt thủ công</strong><br />Mọi khóa học mới cần được quản trị viên phê duyệt trước khi hiển thị trên trang chủ.</p></div>
      </section>
    </div>
  );
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const escapeCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const csv = `\uFEFF${rows.map((row) => row.map(escapeCell).join(",")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ManagementPage({ view, courseId }: ManagementPageProps) {
  switch (view) {
    case "instructor-dashboard": return <InstructorDashboard />;
    case "instructor-courses": return <InstructorCourses />;
    case "instructor-course-create": return <CourseEditor />;
    case "instructor-course-edit": return <CourseEditor courseId={courseId} />;
    case "instructor-students": return <InstructorStudents />;
    case "instructor-earnings": return <InstructorEarnings />;
    case "admin-dashboard": return <AdminDashboard />;
    case "admin-users": return <AdminUsers />;
    case "admin-categories": return <AdminCategories />;
    case "admin-courses": return <AdminCourses />;
    case "admin-orders": return <AdminOrders />;
    case "admin-coupons": return <AdminCoupons />;
    case "admin-refunds": return <AdminRefunds />;
    case "admin-reviews": return <AdminReviews />;
    case "admin-reports": return <AdminReports />;
    case "admin-settings": return <AdminSettings />;
  }
}
