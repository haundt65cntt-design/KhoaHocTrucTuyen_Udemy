import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./student-shell.module.css";

type StudentShellProps = {
  title: string;
  description?: string;
  printable?: boolean;
  children: ReactNode;
};

export default function StudentShell({
  title,
  description,
  printable = false,
  children,
}: StudentShellProps) {
  return (
    <div className={`${styles.shell}${printable ? ` ${styles.printable}` : ""}`}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.brand} href="/" aria-label="Udemy trang chủ">
            udemy<span>.</span>
          </Link>
          <nav aria-label="Điều hướng học viên">
            <Link href="/courses">Khám phá khóa học</Link>
            <Link href="/cart">Giỏ hàng</Link>
            <Link href="/my-courses">Khóa học của tôi</Link>
            <Link href="/certificates">Chứng chỉ</Link>
            <Link href="/profile">Hồ sơ</Link>
          </nav>
        </div>
      </header>
      <main className={styles.main}>
        <div className={styles.pageHeading}>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
