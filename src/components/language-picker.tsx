"use client";

import { useState } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LanguageRoundedIcon from "@mui/icons-material/LanguageRounded";
import { Dialog, IconButton } from "@mui/material";
import { useLanguage } from "../i18n/language-provider";
import { languageOptions } from "../i18n/messages";
import styles from "./language-picker.module.css";

type LanguagePickerProps = {
  className?: string;
};

export default function LanguagePicker({ className }: LanguagePickerProps) {
  const [open, setOpen] = useState(false);
  const { locale, setLocale, t } = useLanguage();
  const selectedLanguage =
    languageOptions.find((language) => language.code === locale)?.label ??
    "Tiếng Việt";

  const openPicker = () => {
    setOpen(true);
  };

  const selectLanguage = (language: (typeof languageOptions)[number]["code"]) => {
    setLocale(language);
    setOpen(false);
  };

  return (
    <>
      <IconButton
        className={className ?? styles.trigger}
        aria-label={`Chọn ngôn ngữ, hiện tại ${selectedLanguage}`}
        title={`Ngôn ngữ: ${selectedLanguage}`}
        onClick={openPicker}
      >
        <LanguageRoundedIcon />
      </IconButton>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="language-dialog-title"
        sx={{
          "& .MuiDialog-paper": {
            borderRadius: "14px",
            margin: "16px",
            maxWidth: "600px",
            padding: { xs: "12px 10px", sm: "18px 20px" },
          },
        }}
      >
        <div className={styles.dialogHeader}>
          <h2 id="language-dialog-title">{t("chooseLanguage")}</h2>
          <IconButton
            aria-label="Đóng"
            onClick={() => setOpen(false)}
            size="small"
          >
            <CloseRoundedIcon />
          </IconButton>
        </div>
        <div className={styles.languageGrid}>
          {languageOptions.map((language) => (
            <button
              className={`${styles.languageOption}${
                locale === language.code ? ` ${styles.selected}` : ""
              }`}
              type="button"
              key={language.code}
              aria-pressed={locale === language.code}
              onClick={() => selectLanguage(language.code)}
            >
              {language.label}
            </button>
          ))}
        </div>
      </Dialog>
    </>
  );
}
