"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SocialAuthButtons from "../../components/social-auth-buttons";
import loginStyles from "../login/login.module.css";
import styles from "./signup.module.css";
import { useLanguage } from "../../i18n/language-provider";
import {
  AuthApiError,
  getInstructorReturnPath,
  loginAuthRequest,
  registerAuthRequest,
} from "../../lib/auth-api";

export default function SignupForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const [stage, setStage] = useState<"details" | "success">("details");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [receiveOffers, setReceiveOffers] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "info">("error");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const messageForError = (error: unknown) => {
    if (
      error instanceof TypeError ||
      (error instanceof Error && /failed to fetch/i.test(error.message))
    ) {
      return "Không kết nối được tới máy chủ Backend. Vui lòng thử lại sau vài giây.";
    }
    if (!(error instanceof AuthApiError)) {
      return t("authServerError");
    }

    if (error.code === "EMAIL_ALREADY_REGISTERED") {
      return t("authEmailExists");
    }
    if (error.code === "VALIDATION_ERROR") {
      return t("authInvalidInput");
    }
    if (
      error.code !== "AUTH_REQUEST_FAILED" &&
      error.code !== "AUTH_SESSION_INVALID_RESPONSE"
    ) {
      return error.code;
    }

    return t("authServerError");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setMessageType("error");

    if (fullName.trim().length < 2) {
      setMessage(t("authInvalidInput"));
      return;
    }

    setIsSubmitting(true);

    try {
      await registerAuthRequest({
        name: fullName,
        email,
        password,
        role: "HocVien",
      });
      const user = await loginAuthRequest(email, password);
      setPassword("");
      const instructorReturnPath = getInstructorReturnPath();
      const destination =
        instructorReturnPath ??
        (user.role === "GiangVien"
          ? "/instructor/courses"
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
      setMessageType("error");
      setMessage(messageForError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const notifyUnavailable = (provider: string) => {
    setMessageType("info");
    setMessage(t("providerUnavailable").replace("{provider}", provider));
  };

  return (
    <div className={loginStyles.formContent}>
      {stage === "details" ? (
        <>
          <form className={loginStyles.form} onSubmit={handleSubmit}>
            <label className={loginStyles.field}>
              <span>{t("fullName")}</span>
              <input
                type="text"
                name="name"
                autoComplete="name"
                placeholder={t("namePlaceholder")}
                minLength={2}
                maxLength={100}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
              />
            </label>
            <label className={loginStyles.field}>
              <span>{t("email")}</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder={t("emailPlaceholder")}
                maxLength={255}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className={loginStyles.field}>
              <span>{t("password")}</span>
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                placeholder={t("passwordPlaceholder")}
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <label className={styles.marketingOptIn}>
              <input
                type="checkbox"
                checked={receiveOffers}
                onChange={(event) => setReceiveOffers(event.target.checked)}
              />
              <span>{t("marketingOptIn")}</span>
            </label>
            <button
              className={loginStyles.submitButton}
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting && (
                <span className={loginStyles.loadingSpinner} aria-hidden="true" />
              )}
              {isSubmitting ? t("authWorking") : t("register")}
            </button>
          </form>

          <div className={loginStyles.separator}>
            <span />
            <p>{t("otherSignup")}</p>
            <span />
          </div>

          <SocialAuthButtons
            action="signup"
            disabled={isSubmitting}
            onUnavailable={notifyUnavailable}
          />

          <p className={styles.legalCopy}>{t("legalAgreement")}</p>
        </>
      ) : (
        <p className={styles.signupSuccess} role="status">
          {t("authSignupSuccess")}
        </p>
      )}

      {message && (
        <p
          className={loginStyles.statusMessage}
          data-status={messageType}
          role={messageType === "error" ? "alert" : "status"}
        >
          {message}
        </p>
      )}

      <div className={loginStyles.accountLinks}>
        <p>
          {t("hasAccount")}{" "}
          <Link
            href="/login"
            onClick={(event) => {
              const returnPath = getInstructorReturnPath();
              if (!returnPath) return;
              event.preventDefault();
              router.push(`/login?redirect=${encodeURIComponent(returnPath)}`);
            }}
          >
            {t("login")}
          </Link>
        </p>
      </div>
    </div>
  );
}
