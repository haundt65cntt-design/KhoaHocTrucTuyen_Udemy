"use client";

import styles from "../app/login/login.module.css";
import { useLanguage } from "../i18n/language-provider";

type SocialAuthButtonsProps = {
  action: "login" | "signup";
  disabled?: boolean;
  onUnavailable: (provider: string) => void;
};

export default function SocialAuthButtons({
  action,
  disabled = false,
  onUnavailable,
}: SocialAuthButtonsProps) {
  const { t } = useLanguage();
  const actionLabel = t(action);

  return (
    <div className={styles.socialButtons} aria-label={`${actionLabel} ${t("with")}`}>
      <button
        className={styles.socialButton}
        type="button"
        disabled={disabled}
        aria-label={`${actionLabel} ${t("with")} Google`}
        onClick={() => onUnavailable("Google")}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.1 5.1 0 0 1-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09a6.9 6.9 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84Z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
          />
        </svg>
      </button>
      <button
        className={styles.socialButton}
        type="button"
        disabled={disabled}
        aria-label={`${actionLabel} ${t("with")} Facebook`}
        onClick={() => onUnavailable("Facebook")}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#1877F2" />
          <path
            fill="#fff"
            d="M13.5 21v-8.2h2.75l.41-3.2H13.5V7.57c0-.93.26-1.56 1.6-1.56h1.7V3.15c-.3-.04-1.35-.13-2.56-.13-2.54 0-4.28 1.55-4.28 4.39V9.6H7.08v3.2h2.88V21h3.54Z"
          />
        </svg>
      </button>
      <button
        className={styles.socialButton}
        type="button"
        disabled={disabled}
        aria-label={`${actionLabel} ${t("with")} Apple`}
        onClick={() => onUnavailable("Apple")}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M18.71 19.5c-.9 1.31-1.85 2.59-3.32 2.61-1.45.03-1.92-.85-3.58-.85s-2.17.82-3.54.88c-1.42.05-2.5-1.42-3.41-2.73-1.86-2.67-3.28-7.53-1.37-10.81.95-1.64 2.67-2.67 4.54-2.7 1.41-.03 2.72.95 3.58.95.86 0 2.47-1.17 4.16-1 .71.03 2.7.29 3.98 2.3-.1.06-2.38 1.38-2.35 4.1.03 3.24 2.84 4.32 2.87 4.33-.03.08-.45 1.57-1.56 3.14ZM14.96 2.8c.74-.9 1.3-2.16 1.16-3.41-1.12.05-2.46.75-3.27 1.65-.72.8-1.35 2.08-1.18 3.3 1.25.1 2.54-.64 3.29-1.54Z"
            transform="translate(0 1)"
          />
        </svg>
      </button>
    </div>
  );
}
