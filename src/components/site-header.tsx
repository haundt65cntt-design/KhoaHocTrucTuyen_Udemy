"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { Button, IconButton, InputBase } from "@mui/material";
import LanguagePicker from "./language-picker";
import { useLanguage } from "../i18n/language-provider";
import { categories } from "../lib/course-catalog";
import { useProfileStore } from "../lib/use-profile-store";
import {
  AuthUser,
  getCurrentUser,
  logoutAuthRequest,
} from "../lib/auth-api";

type AuthStatus = "loading" | "signed-in" | "signed-out" | "error";

type SiteHeaderProps = {
  query: string;
  onQueryChange: (query: string) => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  auth?: {
    user: AuthUser | null;
    status: AuthStatus;
    error: "session" | "logout" | null;
    isLoggingOut: boolean;
    onLogout: () => Promise<boolean>;
    onRetrySession: () => void;
  };
};

export default function SiteHeader({
  query,
  onQueryChange,
  selectedCategory,
  onSelectCategory,
  auth,
}: SiteHeaderProps) {
  const { t } = useLanguage();
  const { profile } = useProfileStore();
  const [showPromo, setShowPromo] = useState(true);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // State dự phòng khi trang cha không truyền prop auth (ví dụ: /courses, /cart)
  const [internalUser, setInternalUser] = useState<AuthUser | null>(null);
  const [internalStatus, setInternalStatus] = useState<AuthStatus>("loading");
  const [internalError, setInternalError] = useState<"session" | "logout" | null>(null);
  const [internalLoggingOut, setInternalLoggingOut] = useState(false);

  const refreshInternalSession = useCallback(async () => {
    setInternalStatus("loading");
    setInternalError(null);
    try {
      const user = await getCurrentUser();
      setInternalUser(user);
      setInternalStatus(user ? "signed-in" : "signed-out");
    } catch {
      setInternalUser(null);
      setInternalStatus("error");
      setInternalError("session");
    }
  }, []);

  const handleInternalLogout = async (): Promise<boolean> => {
    setInternalLoggingOut(true);
    setInternalError(null);
    try {
      await logoutAuthRequest();
      setInternalUser(null);
      setInternalStatus("signed-out");
      return true;
    } catch {
      setInternalError("logout");
      return false;
    } finally {
      setInternalLoggingOut(false);
    }
  };

  useEffect(() => {
    if (auth) return;
    let isMounted = true;
    getCurrentUser()
      .then((user) => {
        if (!isMounted) return;
        setInternalUser(user);
        setInternalStatus(user ? "signed-in" : "signed-out");
      })
      .catch(() => {
        if (!isMounted) return;
        setInternalUser(null);
        setInternalStatus("error");
        setInternalError("session");
      });

    return () => {
      isMounted = false;
    };
  }, [auth]);

  const effectiveAuth = auth ?? {
    user: internalUser,
    status: internalStatus,
    error: internalError,
    isLoggingOut: internalLoggingOut,
    onLogout: handleInternalLogout,
    onRetrySession: () => void refreshInternalSession(),
  };

  const selectMenuCategory = (category: string) => {
    onSelectCategory(category);
    setCategoryMenuOpen(false);
    setMobileMenuOpen(false);
    document.getElementById("courses")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleLogout = async () => {
    if (await effectiveAuth.onLogout()) {
      setProfileMenuOpen(false);
    }
  };

  const displayName =
    profile?.displayName.trim() || effectiveAuth.user?.name || "";

  return (
    <>
      {showPromo && (
        <div className="promo-banner" role="region" aria-label={t("promoLead")}>
          <p className="promo-text">
            <strong>{t("promoLead")}</strong>{" "}
            <Link href="/courses">{t("promoHighlight")}</Link> {t("promoTail")}
          </p>
          <IconButton
            className="promo-close"
            size="small"
            aria-label={t("closePromo")}
            onClick={() => setShowPromo(false)}
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </div>
      )}

      <header className="site-header">
        <Link className="brand" href="/" aria-label="Udemy trang chủ">
          <span className="brand-caret" aria-hidden="true">^</span>
          udemy
        </Link>
        <div className="category-menu">
          <button
            className="explore-link category-menu-trigger"
            type="button"
            aria-expanded={categoryMenuOpen}
            aria-controls="desktop-category-menu"
            onClick={() => setCategoryMenuOpen((open) => !open)}
          >
            {t("explore")}
            <ExpandMoreRoundedIcon fontSize="small" />
          </button>
          {categoryMenuOpen && (
            <div className="category-menu-panel" id="desktop-category-menu">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.value}
                  aria-pressed={selectedCategory === category.value}
                  onClick={() => selectMenuCategory(category.value)}
                >
                  {t(category.label)}
                </button>
              ))}
            </div>
          )}
        </div>
        {effectiveAuth.status !== "loading" && !effectiveAuth.user && (
          <Link className="explore-link header-signup-link" href="/signup">
            {t("signup")}
          </Link>
        )}
        <form className="search-bar" role="search" action="/courses" method="get">
          <SearchRoundedIcon aria-hidden="true" />
          <InputBase
            name="q"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t("search")}
            inputProps={{ "aria-label": t("search") }}
            fullWidth
          />
          {query && (
            <button
              className="clear-search"
              type="button"
              onClick={() => onQueryChange("")}
              aria-label={t("clearSearch")}
            >
              ×
            </button>
          )}
        </form>
        <nav className="header-links" aria-label="Điều hướng chính">
          {effectiveAuth.status === "loading" ? null : effectiveAuth.user ? (
            <>
              <Link href="/my-courses">{t("learning")}</Link>
              {effectiveAuth.user.role === "GiangVien" && (
                <Link href="/instructor/courses">Giảng viên</Link>
              )}
              {effectiveAuth.user.role === "Admin" && (
                <Link href="/admin/dashboard">Admin</Link>
              )}
            </>
          ) : (
            <>
              <Link href="/#teach">{t("udemyBusiness")}</Link>
              <Link href="/instructor/register">Giảng viên</Link>
            </>
          )}
        </nav>
        <IconButton
          component={Link}
          href="/cart"
          className="header-icon"
          aria-label={t("cart")}
        >
          <ShoppingCartOutlinedIcon />
        </IconButton>
        {effectiveAuth.user ? (
          <div className="profile-menu">
            <button
              className="profile-avatar"
              type="button"
              aria-label={`Tài khoản: ${displayName}`}
              aria-expanded={profileMenuOpen}
              onClick={() => setProfileMenuOpen((open) => !open)}
            >
              {profile?.avatarDataUrl ? (
                <Image
                  className="profile-avatar-image"
                  src={profile.avatarDataUrl}
                  alt=""
                  width={42}
                  height={42}
                  unoptimized
                />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </button>
            {profileMenuOpen && (
              <div className="profile-dropdown">
                <div className="profile-summary">
                  <strong>{displayName}</strong>
                  <span>{effectiveAuth.user.email}</span>
                </div>
                {effectiveAuth.error === "logout" && (
                  <p className="profile-action-error" role="alert">
                    {t("authServerError")}
                  </p>
                )}
                {effectiveAuth.user.role === "Admin" && (
                  <Link href="/admin/dashboard">{t("adminDashboardTitle")}</Link>
                )}
                {effectiveAuth.user.role === "GiangVien" && (
                  <>
                    <Link href="/instructor/profile">Hồ sơ giảng viên</Link>
                    <Link href="/instructor/courses">Khóa học giảng dạy</Link>
                  </>
                )}
                <Link href="/my-courses">Khóa học của tôi</Link>
                <Link href="/certificates">Chứng chỉ</Link>
                <Link href="/profile">Hồ sơ cá nhân</Link>
                <Link href="/cart">Giỏ hàng</Link>
                <Link href="/#courses">Danh sách yêu thích</Link>
                <button
                  type="button"
                  disabled={effectiveAuth.isLoggingOut}
                  aria-busy={effectiveAuth.isLoggingOut}
                  onClick={handleLogout}
                >
                  {effectiveAuth.isLoggingOut ? (
                    <>
                      <span className="auth-inline-spinner" aria-hidden="true" />
                      {t("authWorking")}
                    </>
                  ) : (
                    t("logout")
                  )}
                </button>
              </div>
            )}
          </div>
        ) : effectiveAuth.status === "loading" ? (
          <span className="auth-inline-loading" role="status" aria-busy="true">
            <span className="auth-inline-spinner" aria-hidden="true" />
            {t("authChecking")}
          </span>
        ) : (
          <div className="auth-actions">
            <Button className="login-button" variant="outlined" href="/login">
              {t("login")}
            </Button>
            <Button className="signup-button" variant="contained" href="/signup">
              {t("signup")}
            </Button>
          </div>
        )}
        <LanguagePicker className="language-button" />
        <IconButton
          className="mobile-menu-toggle"
          aria-label={t("menu")}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <CloseRoundedIcon /> : <MenuRoundedIcon />}
        </IconButton>
        {mobileMenuOpen && (
          <div className="mobile-menu" id="mobile-navigation">
            <nav className="mobile-menu-links" aria-label={t("menu")}>
              <Link href="/courses" onClick={() => setMobileMenuOpen(false)}>
                {t("explore")}
              </Link>
              <Link href="/#teach" onClick={() => setMobileMenuOpen(false)}>
                {t("udemyBusiness")}
              </Link>
              <Link href="/#teach" onClick={() => setMobileMenuOpen(false)}>
                {t("teaching")}
              </Link>
            </nav>
            <div className="mobile-menu-categories">
              <p>{t("browseCategories")}</p>
              <div>
                {categories.map((category) => (
                  <button
                    type="button"
                    key={category.value}
                    aria-pressed={selectedCategory === category.value}
                    onClick={() => selectMenuCategory(category.value)}
                  >
                    {t(category.label)}
                  </button>
                ))}
              </div>
            </div>
            {effectiveAuth.status !== "loading" && !effectiveAuth.user && (
              <div className="mobile-menu-auth">
                <Link href="/login">{t("login")}</Link>
                <Link href="/signup">{t("signup")}</Link>
              </div>
            )}
            <div className="mobile-menu-language">
              <LanguagePicker className="mobile-language-button" />
            </div>
          </div>
        )}
      </header>

      {effectiveAuth.error === "session" && (
        <div className="auth-session-error" role="alert">
          <span>{t("authServerError")}</span>
          <button type="button" onClick={effectiveAuth.onRetrySession}>
            {t("authRetry")}
          </button>
        </div>
      )}
    </>
  );
}