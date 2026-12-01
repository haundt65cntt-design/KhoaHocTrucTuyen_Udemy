"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useEffect } from "react";
import LanguagePicker from "./language-picker";
import styles from "../app/login/login.module.css";
import { useLanguage } from "../i18n/language-provider";

type AuthShellProps = {
  pageType: "login" | "signup";
  children: ReactNode;
};

export default function AuthShell({
  pageType,
  children,
}: AuthShellProps) {
  const { t } = useLanguage();
  const title = pageType === "login" ? t("loginTitle") : t("signupTitle");
  const description =
    pageType === "login" ? t("loginDescription") : "";
  const eyebrow =
    pageType === "login" ? t("welcomeBack") : t("signupEyebrow");

  useEffect(() => {
    document.title = `${title} | Udemy`;
  }, [title]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="Udemy trang chủ">
          udemy<span>.</span>
        </Link>
        <div className={styles.headerActions}>
          <LanguagePicker className={styles.languageTrigger} />
          <Link className={styles.backLink} href="/">
            {t("backHome")}
          </Link>
        </div>
      </header>

      <div className={styles.content}>
        <section className={styles.artPanel} aria-label="Học tập cùng Udemy">
          <div className={styles.artGlow} />
          <div className={styles.artOrbit} />
          <div className={styles.artCopy}>
            <span className={styles.artEyebrow}>{t("artEyebrow")}</span>
            <h1>
                {t("artTitleOne")}
              <br />
                {t("artTitleTwo")}
              <br />
                <span>{t("artTitleThree")}</span>
            </h1>
              <p>{t("artDescription")}</p>
          </div>
          <div className={styles.learningCard}>
            <div className={styles.cardIcon}>
              <span>&lt;/&gt;</span>
            </div>
            <div className={styles.cardText}>
              <strong>{t("artCourse")}</strong>
              <span>{t("artCourseDesc")}</span>
            </div>
            <span className={styles.playIcon} aria-hidden="true">▶</span>
          </div>
          <div className={styles.progressCard}>
            <span className={styles.progressIcon} aria-hidden="true">✓</span>
            <span>
              <strong>{t("artProgress")}</strong>
              <small>{t("artProgressDesc")}</small>
            </span>
          </div>
          <span className={styles.sparkle} aria-hidden="true">✦</span>
          <span className={styles.artDot} aria-hidden="true" />
        </section>

        <section className={styles.formPanel} aria-labelledby="auth-title">
          <div className={styles.formIntro}>
            <span className={styles.mobileEyebrow}>{eyebrow}</span>
            <h2 id="auth-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {children}
        </section>
      </div>

      <footer className={styles.footer}>
        <span>© 2025 Udemy, Inc.</span>
        <span>{t("footerTagline")}</span>
      </footer>
    </main>
  );
}
