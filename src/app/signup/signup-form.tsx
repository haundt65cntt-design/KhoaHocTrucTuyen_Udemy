"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SocialAuthButtons from "../../components/social-auth-buttons";
import loginStyles from "../login/login.module.css";
import styles from "./signup.module.css";
import { useLanguage } from "../../i18n/language-provider";
import { AuthApiError, submitAuthRequest } from "../../lib/auth-api";

export default function SignupForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const [stage, setStage] = useState<"details" | "verification">("details");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [receiveOffers, setReceiveOffers] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "info">("error");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (stage !== "verification" || resendSeconds === 0) {
      return;
    }

    const timer = window.setTimeout(
      () => setResendSeconds((seconds) => seconds - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [stage, resendSeconds]);

  const messageForError = (error: unknown) => {
    if (!(error instanceof AuthApiError)) {
      return t("authServerError");
    }

    if (error.code === "EMAIL_ALREADY_REGISTERED") {
      return t("authEmailExists");
    }
    if (error.code === "PASSWORD_TOO_LONG") {
      return t("authPasswordTooLong");
    }
    if (
      error.code === "REGISTRATION_CODE_INVALID" ||
      error.code === "REGISTRATION_CODE_EXPIRED" ||
      error.code === "REGISTRATION_CODE_TOO_MANY_ATTEMPTS"
    ) {
      return t("authCodeInvalid");
    }
    if (error.code === "EMAIL_NOT_CONFIGURED") {
      return t("authEmailNotConfigured");
    }
    if (
      error.code === "EMAIL_DELIVERY_FAILED" ||
      error.code === "EMAIL_CONFIGURATION_INVALID"
    ) {
      return t("authEmailDeliveryFailed");
    }
    if (
      error.code === "REGISTRATION_CODE_RESEND_TOO_SOON" ||
      error.code === "REGISTRATION_CODE_RATE_LIMITED"
    ) {
      return t("authResendTooSoon");
    }

    return t("authServerError");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setMessageType("error");
    setIsSubmitting(true);

    try {
      await submitAuthRequest("register/request-code", {
        name: fullName,
        email,
        password,
      });
      setStage("verification");
      setVerificationCode("");
      setResendSeconds(60);
      setMessageType("info");
      setMessage(t("authVerificationSent").replace("{email}", email.trim()));
    } catch (error) {
      setMessageType("error");
      setMessage(messageForError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setMessageType("error");
    setIsSubmitting(true);

    try {
      await submitAuthRequest("register/verify-code", {
        email,
        code: verificationCode,
      });
      router.replace("/");
      router.refresh();
    } catch (error) {
      setMessageType("error");
      setMessage(messageForError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    setMessage("");
    setMessageType("error");
    setIsSubmitting(true);

    try {
      await submitAuthRequest("register/request-code", {
        name: fullName,
        email,
        password,
      });
      setVerificationCode("");
      setResendSeconds(60);
      setMessageType("info");
      setMessage(t("authVerificationSent").replace("{email}", email.trim()));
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
              {isSubmitting ? t("authWorking") : t("continue")}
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
        <form className={loginStyles.form} onSubmit={handleVerify}>
          <p className={styles.verificationHint}>
            {t("authVerificationSent").replace("{email}", email.trim())}
          </p>
          <label className={loginStyles.field}>
            <span>{t("authVerificationCode")}</span>
            <input
              type="text"
              name="verificationCode"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={verificationCode}
              onChange={(event) =>
                setVerificationCode(event.target.value.replace(/\D/g, ""))
              }
              required
            />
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
            {isSubmitting ? t("authWorking") : t("authVerifyAndSignup")}
          </button>
          <div className={styles.verificationActions}>
            <button
              className={styles.textButton}
              type="button"
              onClick={handleResend}
              disabled={isSubmitting || resendSeconds > 0}
              aria-busy={isSubmitting}
            >
              {isSubmitting
                ? t("authWorking")
                : resendSeconds > 0
                  ? t("authResendWait").replace(
                      "{seconds}",
                      String(resendSeconds),
                    )
                  : t("authResendCode")}
            </button>
            <button
              className={styles.textButton}
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setStage("details");
                setMessage("");
              }}
            >
              {t("authEditSignup")}
            </button>
          </div>
        </form>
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
          {t("hasAccount")} <Link href="/login">{t("login")}</Link>
        </p>
      </div>
    </div>
  );
}
