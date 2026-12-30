"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import SocialAuthButtons from "../../components/social-auth-buttons";
import styles from "./login.module.css";
import { useLanguage } from "../../i18n/language-provider";
import {
  AuthApiError,
  getInstructorReturnPath,
  loginAuthRequest,
} from "../../lib/auth-api";

type LoginStep = "email" | "password";

export default function LoginForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const justRegistered = searchParams.get("registered") === "1";
  const [step, setStep] = useState<LoginStep>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState(
    justRegistered ? t("authSignupSuccess") : "",
  );
  const [messageType, setMessageType] = useState<"error" | "info">(
    justRegistered ? "info" : "error",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setMessageType("error");

    if (step === "email") {
      setStep("password");
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await loginAuthRequest(email, password);
      const instructorReturnPath = getInstructorReturnPath();
      const destination =
        instructorReturnPath ??
        (user.role === "GiangVien"
          ? "/instructor/profile"
          : user.role === "Admin"
            ? "/admin/dashboard"
            : "/");
      if (instructorReturnPath) {
        window.location.assign(destination);
        return;
      }
      router.replace(destination);
      router.refresh();
    } catch (error) {
      if (error instanceof AuthApiError && error.code === "INVALID_CREDENTIALS") {
        setMessage(t("authInvalidCredentials"));
      } else if (error instanceof AuthApiError && error.code === "ACCOUNT_INACTIVE") {
        setMessage(t("authAccountInactive"));
      } else if (error instanceof AuthApiError && error.code === "VALIDATION_ERROR") {
        setMessage(t("authInvalidInput"));
      } else if (
        error instanceof AuthApiError &&
        error.code !== "AUTH_REQUEST_FAILED" &&
        error.code !== "AUTH_SESSION_INVALID_RESPONSE"
      ) {
        setMessage(error.code);
      } else if (
        error instanceof TypeError ||
        (error instanceof Error && /failed to fetch/i.test(error.message))
      ) {
        setMessage(
          "Không kết nối được tới máy chủ Backend. Có thể Render đang khởi động lại, vui lòng đợi vài giây rồi bấm Đăng nhập lại.",
        );
      } else {
        setMessage(t("authServerError"));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const notifyUnavailable = (provider: string) => {
    setMessageType("info");
    setMessage(t("providerUnavailable").replace("{provider}", provider));
  };

  return (
    <div className={styles.formContent}>
      <form className={styles.form} onSubmit={handleSubmit}>
        {step === "email" ? (
          <label className={styles.field}>
            <span>{t("email")}</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder={t("emailPlaceholder")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
        ) : (
          <>
            <div className={styles.emailSummary}>
              <span>{email}</span>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setMessage("");
                }}
              >
                {t("changeEmail")}
              </button>
            </div>
            <label className={styles.field}>
              <span>{t("password")}</span>
              <div className={styles.passwordInput}>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  placeholder={t("passwordPlaceholder")}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className={styles.showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                >
                  {showPassword ? t("hidePassword") : t("showPassword")}
                </button>
              </div>
            </label>
            <button
              className={styles.forgotPassword}
              type="button"
              onClick={() => {
                setMessageType("info");
                setMessage(t("passwordRecoveryUnavailable"));
              }}
            >
              {t("forgotPassword")}
            </button>
          </>
        )}

        <button
          className={styles.submitButton}
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting && (
            <span className={styles.loadingSpinner} aria-hidden="true" />
          )}
          {isSubmitting
            ? t("authWorking")
            : step === "email"
              ? t("continue")
              : t("loginAction")}
        </button>
      </form>

      <div className={styles.separator}>
        <span />
        <p>{t("otherLogin")}</p>
        <span />
      </div>

      <SocialAuthButtons
        action="login"
        disabled={isSubmitting}
        onUnavailable={notifyUnavailable}
      />

      {message && (
        <p
          className={styles.statusMessage}
          data-status={messageType}
          role={messageType === "error" ? "alert" : "status"}
        >
          {message}
        </p>
      )}

      <div className={styles.accountLinks}>
        <p>
          {t("noAccount")}{" "}
          <Link
            href="/signup"
            onClick={(event) => {
              const returnPath = getInstructorReturnPath();
              if (!returnPath) return;
              event.preventDefault();
              router.push(
                `/instructor/register?redirect=${encodeURIComponent(returnPath)}`,
              );
            }}
          >
            {t("register")}
          </Link>
        </p>
        <p>
          <Link href="/admin/login">
            Đăng nhập Quản trị viên (Admin)
          </Link>
        </p>
        <button
          className={styles.organizationButton}
          type="button"
          onClick={() => {
            setMessageType("info");
            setMessage(t("orgUnavailable"));
          }}
        >
          {t("orgLogin")}
        </button>
      </div>
    </div>
  );
}
