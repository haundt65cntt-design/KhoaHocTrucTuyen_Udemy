"use client";

import { ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AccountBalanceWalletRounded,
  AdminPanelSettingsRounded,
  BarChartRounded,
  CategoryRounded,
  DashboardRounded,
  DiscountRounded,
  GroupsRounded,
  MenuRounded,
  NotificationsNoneRounded,
  OndemandVideoRounded,
  PeopleAltRounded,
  RateReviewRounded,
  SettingsRounded,
  ShoppingBagRounded,
  SyncAltRounded,
} from "@mui/icons-material";
import { IconButton } from "@mui/material";
import styles from "../management/management.module.css";

const instructorNavigation = [
  { href: "/instructor/dashboard", label: "Tổng quan", icon: DashboardRounded },
  { href: "/instructor/courses", label: "Khóa học", icon: OndemandVideoRounded },
  { href: "/instructor/students", label: "Học viên", icon: GroupsRounded },
  { href: "/instructor/earnings", label: "Doanh thu", icon: AccountBalanceWalletRounded },
];

const adminNavigation = [
  { href: "/admin/dashboard", label: "Tổng quan", icon: DashboardRounded },
  { href: "/admin/users", label: "Người dùng", icon: PeopleAltRounded },
  { href: "/admin/categories", label: "Danh mục", icon: CategoryRounded },
  { href: "/admin/courses", label: "Duyệt khóa học", icon: OndemandVideoRounded },
  { href: "/admin/orders", label: "Đơn hàng", icon: ShoppingBagRounded },
  { href: "/admin/coupons", label: "Mã giảm giá", icon: DiscountRounded },
  { href: "/admin/refunds", label: "Hoàn tiền", icon: SyncAltRounded },
  { href: "/admin/reviews", label: "Đánh giá", icon: RateReviewRounded },
  { href: "/admin/reports", label: "Báo cáo", icon: BarChartRounded },
  { href: "/admin/settings", label: "Cài đặt", icon: SettingsRounded },
];

function getPageTitle(pathname: string) {
  if (pathname === "/instructor/dashboard") return "Dashboard giảng viên";
  if (pathname === "/instructor/courses/create") return "Tạo khóa học";
  if (pathname.includes("/instructor/courses/") && pathname.endsWith("/edit")) {
    return "Chỉnh sửa khóa học";
  }
  if (pathname === "/instructor/courses") return "Quản lý khóa học";
  if (pathname === "/instructor/students") return "Học viên của tôi";
  if (pathname === "/instructor/earnings") return "Doanh thu";
  if (pathname === "/admin/dashboard") return "Dashboard quản trị";
  if (pathname === "/admin/users") return "Quản lý người dùng";
  if (pathname === "/admin/categories") return "Quản lý danh mục";
  if (pathname === "/admin/courses") return "Duyệt khóa học";
  if (pathname === "/admin/orders") return "Quản lý đơn hàng";
  if (pathname === "/admin/coupons") return "Mã giảm giá";
  if (pathname === "/admin/refunds") return "Yêu cầu hoàn tiền";
  if (pathname === "/admin/reviews") return "Quản lý đánh giá";
  if (pathname === "/admin/reports") return "Báo cáo thống kê";
  return "Cài đặt hệ thống";
}

export default function ManagementShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const navigation = isAdmin ? adminNavigation : instructorNavigation;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pageTitle = getPageTitle(pathname);

  return (
    <div className={styles.portal}>
      <aside
        className={`${styles.sidebar}${mobileMenuOpen ? ` ${styles.sidebarOpen}` : ""}`}
        aria-label="Điều hướng quản lý"
      >
        <Link className={styles.brand} href={isAdmin ? "/admin/dashboard" : "/instructor/dashboard"}>
          <span className={styles.brandMark}>u.</span>
          <span>udemy<span className={styles.brandDot}>.</span></span>
        </Link>

        <div className={styles.workspaceLabel}>WORKSPACE</div>
        <div className={styles.roleCard}>
          <span className={styles.roleIcon}>
            {isAdmin ? <AdminPanelSettingsRounded /> : <OndemandVideoRounded />}
          </span>
          <span>
            <strong>{isAdmin ? "Quản trị viên" : "Giảng viên"}</strong>
            <small>{isAdmin ? "Quản lý nền tảng" : "Không gian giảng dạy"}</small>
          </span>
        </div>

        <nav className={styles.navigation}>
          <span className={styles.navCaption}>MENU CHÍNH</span>
          {navigation.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href ||
              (href === "/instructor/courses" &&
                pathname.startsWith("/instructor/courses/"));
            return (
              <Link
                className={`${styles.navLink}${active ? ` ${styles.navLinkActive}` : ""}`}
                href={href}
                key={href}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
              >
                <Icon className={styles.navIcon} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.sidebarBottom}>
          <div className={styles.helpCard}>
            <span className={styles.helpIcon}>?</span>
            <strong>Cần trợ giúp?</strong>
            <p>Trung tâm hỗ trợ luôn sẵn sàng giúp bạn.</p>
            <a href="mailto:support@example.com">Liên hệ hỗ trợ <span>→</span></a>
          </div>
          <Link
            className={styles.switchRole}
            href={isAdmin ? "/instructor/dashboard" : "/admin/dashboard"}
            onClick={() => setMobileMenuOpen(false)}
          >
            <SyncAltRounded />
            Chuyển sang {isAdmin ? "giảng viên" : "quản trị"}
          </Link>
          <div className={styles.sidebarFoot}>© 2026 Udemy Learning</div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <button
          aria-label="Đóng menu"
          className={styles.scrim}
          type="button"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <IconButton
            aria-label="Mở menu"
            className={styles.menuButton}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <MenuRounded />
          </IconButton>
          <div className={styles.breadcrumb}>
            <span>{isAdmin ? "Quản trị" : "Giảng viên"}</span>
            <span className={styles.breadcrumbSlash}>/</span>
            <strong>{pageTitle}</strong>
          </div>
          <div className={styles.topbarActions}>
            <span className={styles.demoBadge}>Dữ liệu minh họa</span>
            <IconButton aria-label="Thông báo" className={styles.notificationButton}>
              <NotificationsNoneRounded />
              <i />
            </IconButton>
            <div className={styles.profile}>
              <span className={styles.avatar}>NA</span>
              <span className={styles.profileText}>
                <strong>Nguyễn An</strong>
                <small>{isAdmin ? "Quản trị viên" : "Giảng viên"}</small>
              </span>
            </div>
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
