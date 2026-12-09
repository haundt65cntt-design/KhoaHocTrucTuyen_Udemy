"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { useLanguage } from "../i18n/language-provider";
import { type AuthSessionState, useAuthSession } from "../lib/use-auth-session";
import { useProfileStore } from "../lib/use-profile-store";
import styles from "./account-header-actions.module.css";

type AccountHeaderActionsProps = {
  auth?: AuthSessionState;
  showCartLink?: boolean;
  compactLinks?: boolean;
};

export default function AccountHeaderActions({
  auth: externalAuth,
  showCartLink = true,
  compactLinks = false,
}: AccountHeaderActionsProps) {
  const internalAuth = useAuthSession();
  const auth = externalAuth ?? internalAuth;
  const { t } = useLanguage();
  const { profile } = useProfileStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  const displayName = profile?.displayName.trim() || auth.user?.name || "";

  const handleLogout = async () => {
    if (await auth.onLogout()) {
      setMenuOpen(false);
    }
  };

  return (
    <div className={styles.accountArea}>
      {auth.status === "loading" ? (
        <span className={styles.loading} role="status" aria-busy="true">
          <span className={styles.spinner} aria-hidden="true" />
          {t("authChecking")}
        </span>
      ) : auth.user ? (
        <>
          {!compactLinks && (
            <>
              <Link className={styles.navLink} href="/my-courses">
                {t("learning")}
              </Link>
              {auth.user.role === "GiangVien" && (
                <Link className={styles.navLink} href="/instructor/courses">
                  Giảng viên
                </Link>
              )}
              {auth.user.role === "Admin" && (
                <Link className={styles.navLink} href="/admin/dashboard">
                  Admin
                </Link>
              )}
            </>
          )}
          {showCartLink && (
            <Link className={styles.iconLink} href="/cart" aria-label={t("cart")}>
              <ShoppingCartOutlinedIcon fontSize="small" />
            </Link>
          )}
          <div className={styles.profileMenu} ref={menuRef}>
            <button
              className={styles.profileAvatar}
              type="button"
              aria-label={`Tài khoản: ${displayName}`}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {profile?.avatarDataUrl ? (
                <Image
                  className={styles.profileAvatarImage}
                  src={profile.avatarDataUrl}
                  alt=""
                  width={38}
                  height={38}
                  unoptimized
                />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </button>
            {menuOpen && (
              <div className={styles.profileDropdown}>
                <div className={styles.profileSummary}>
                  <strong>{displayName}</strong>
                  <span>{auth.user.email}</span>
                </div>
                {auth.error === "logout" && (
                  <p className={styles.actionError} role="alert">
                    {t("authServerError")}
                  </p>
                )}
                {auth.user.role === "Admin" && (
                  <Link
                    href="/admin/dashboard"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("adminDashboardTitle")}
                  </Link>
                )}
                {auth.user.role === "GiangVien" && (
                  <>
                    <Link
                      href="/instructor/profile"
                      onClick={() => setMenuOpen(false)}
                    >
                      Hồ sơ giảng viên
                    </Link>
                    <Link
                      href="/instructor/courses"
                      onClick={() => setMenuOpen(false)}
                    >
                      Khóa học giảng dạy
                    </Link>
                  </>
                )}
                <Link href="/my-courses" onClick={() => setMenuOpen(false)}>
                  Khóa học của tôi
                </Link>
                <Link href="/certificates" onClick={() => setMenuOpen(false)}>
                  Chứng chỉ
                </Link>
                <Link href="/profile" onClick={() => setMenuOpen(false)}>
                  Hồ sơ cá nhân
                </Link>
                <Link href="/cart" onClick={() => setMenuOpen(false)}>
                  Giỏ hàng
                </Link>
                <button
                  type="button"
                  disabled={auth.isLoggingOut}
                  aria-busy={auth.isLoggingOut}
                  onClick={handleLogout}
                >
                  {auth.isLoggingOut ? (
                    <>
                      <span className={styles.spinner} aria-hidden="true" />
                      {t("authWorking")}
                    </>
                  ) : (
                    t("logout")
                  )}
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {showCartLink && (
            <Link className={styles.iconLink} href="/cart" aria-label={t("cart")}>
              <ShoppingCartOutlinedIcon fontSize="small" />
            </Link>
          )}
          <Link className={styles.loginLink} href="/login">
            {t("login")}
          </Link>
          <Link className={styles.signupLink} href="/signup">
            {t("signup")}
          </Link>
        </>
      )}
    </div>
  );
}
