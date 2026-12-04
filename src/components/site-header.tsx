"use client";

import { useState } from "react";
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
import type { AuthUser } from "../lib/auth-api";

type AuthStatus = "loading" | "signed-in" | "signed-out" | "error";

type SiteHeaderProps = {
  query: string;
  onQueryChange: (query: string) => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  auth: {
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

  const selectMenuCategory = (category: string) => {
    onSelectCategory(category);
    setCategoryMenuOpen(false);
    setMobileMenuOpen(false);
    document.getElementById("courses")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleLogout = async () => {
    if (await auth.onLogout()) {
      setProfileMenuOpen(false);
    }
  };
  const displayName = profile?.displayName.trim() || auth.user?.name || "";

  return (
    <>
      {showPromo && (
        <div className="promo-banner" role="region" aria-label={t("promoLead")}>
          <p className="promo-text">
            <strong>{t("promoLead")}</strong>{" "}
            <a href="#courses">{t("promoHighlight")}</a> {t("promoTail")}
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
        <a className="brand" href="#" aria-label="Udemy trang chủ">
          <span className="brand-caret" aria-hidden="true">^</span>
          udemy
        </a>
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
        {auth.status !== "loading" && !auth.user && (
          <a className="explore-link header-signup-link" href="/signup">
            {t("signup")}
          </a>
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
          {auth.status === "loading" ? null : auth.user ? (
            <Link href="/my-courses">{t("learning")}</Link>
          ) : (
            <>
              <a href="#teach">{t("udemyBusiness")}</a>
              <Link href="/instructor/courses">Giảng viên</Link>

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
        {auth.user ? (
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
                  <span>{auth.user.email}</span>
                </div>
                {auth.error === "logout" && (
                  <p className="profile-action-error" role="alert">
                    {t("authServerError")}
                  </p>
                )}
                <Link href="/my-courses">Khóa học của tôi</Link>
                <Link href="/certificates">Chứng chỉ</Link>
                <Link href="/profile">Hồ sơ cá nhân</Link>
                <Link href="/cart">Giỏ hàng</Link>
                <a href="#courses">Danh sách yêu thích</a>
                <button
                  type="button"
                  disabled={auth.isLoggingOut}
                  aria-busy={auth.isLoggingOut}
                  onClick={handleLogout}
                >
                  {auth.isLoggingOut ? (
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
        ) : auth.status === "loading" ? (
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
              <a href="#courses" onClick={() => setMobileMenuOpen(false)}>
                {t("explore")}
              </a>
              <a href="#teach" onClick={() => setMobileMenuOpen(false)}>
                {t("udemyBusiness")}
              </a>
              <a href="#teach" onClick={() => setMobileMenuOpen(false)}>
                {t("teaching")}
              </a>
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
            {auth.status !== "loading" && !auth.user && (
              <div className="mobile-menu-auth">
                <a href="/login">{t("login")}</a>
                <a href="/signup">{t("signup")}</a>
              </div>
            )}
            <div className="mobile-menu-language">
              <LanguagePicker className="mobile-language-button" />
            </div>
          </div>
        )}
      </header>

      {auth.error === "session" && (
        <div className="auth-session-error" role="alert">
          <span>{t("authServerError")}</span>
          <button type="button" onClick={auth.onRetrySession}>
            {t("authRetry")}
          </button>
        </div>
      )}
    </>
  );
}
