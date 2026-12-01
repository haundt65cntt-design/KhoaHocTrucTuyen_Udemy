"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import SocialAuthButtons from "../../components/social-auth-buttons";
import loginStyles from "../login/login.module.css";
import styles from "./signup.module.css";
import { useLanguage } from "../../i18n/language-provider";

export default function SignupForm() {
  const { t } = useLanguage();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [receiveOffers, setReceiveOffers] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(t("signupUnavailable"));
  };

  const notifyUnavailable = (provider: string) => {
    setMessage(t("providerUnavailable").replace("{provider}", provider));
  };

  return (
    <div className={loginStyles.formContent}>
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
        <label className={styles.marketingOptIn}>
          <input
            type="checkbox"
            checked={receiveOffers}
            onChange={(event) => setReceiveOffers(event.target.checked)}
          />
          <span>
            {t("marketingOptIn")}
          </span>
        </label>
        <button className={loginStyles.submitButton} type="submit">
          {t("continue")}
        </button>
      </form>

      <div className={loginStyles.separator}>
        <span />
        <p>{t("otherSignup")}</p>
        <span />
      </div>

      <SocialAuthButtons action="signup" onUnavailable={notifyUnavailable} />

      <p className={styles.legalCopy}>
        {t("legalAgreement")}
      </p>

      {message && (
        <p className={loginStyles.statusMessage} role="status">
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
