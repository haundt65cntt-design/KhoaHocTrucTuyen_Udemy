import type { Metadata } from "next";
import { ReactNode, Suspense } from "react";
import ManagementShell from "@/components/management-shell";
import { ManagementProvider } from "@/management/management-provider";
import styles from "@/management/management.module.css";

export const metadata: Metadata = {
  title: "Quản lý nội dung | Udemy Learning",
  description: "Không gian quản lý khóa học, học viên và hoạt động nền tảng.",
};

export default function ManagementLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ManagementProvider>
      <Suspense fallback={<div className={styles.loadingState}>Đang tải trang quản lý...</div>}>
        <ManagementShell>{children}</ManagementShell>
      </Suspense>
    </ManagementProvider>
  );
}
