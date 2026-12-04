"use client";

import { type ChangeEvent, type FormEvent, useState } from "react";
import Image from "next/image";
import {
  saveStudentProfile,
  type StudentProfile,
} from "../../lib/profile-store";
import { useProfileStore } from "../../lib/use-profile-store";
import styles from "./profile.module.css";

const EMPTY_PROFILE: StudentProfile = {
  displayName: "",
  email: "",
  bio: "",
  avatarDataUrl: null,
};

export default function ProfileContent() {
  const { profile, error: loadError, ready } = useProfileStore();
  const [draft, setDraft] = useState<Partial<StudentProfile>>({});
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");

  const currentProfile = { ...EMPTY_PROFILE, ...profile, ...draft };
  const error = actionError || loadError;

  const handleAvatarChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setActionError("Ảnh đại diện chỉ hỗ trợ định dạng JPG, PNG hoặc WebP.");
      setSuccess("");
      return;
    }
    if (file.size > 1024 * 1024) {
      setActionError("Ảnh đại diện cần có dung lượng tối đa 1 MB.");
      setSuccess("");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setActionError("Không thể đọc ảnh đã chọn. Vui lòng thử lại.");
      setSuccess("");
    };
    reader.onload = () => {
      const avatarDataUrl = reader.result;
      if (typeof avatarDataUrl !== "string") {
        setActionError("Không thể đọc ảnh đã chọn. Vui lòng thử lại.");
        setSuccess("");
        return;
      }
      setDraft((current) => ({ ...current, avatarDataUrl }));
      setActionError("");
      setSuccess("");
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      saveStudentProfile(currentProfile);
      setDraft({});
      setActionError("");
      setSuccess("Đã lưu hồ sơ demo trên trình duyệt này.");
    } catch (saveError) {
      setActionError(
        saveError instanceof Error
          ? saveError.message
          : "Không thể lưu hồ sơ. Vui lòng thử lại.",
      );
      setSuccess("");
    }
  };

  return (
    <div className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.avatarSection}>
          <div className={styles.avatar} aria-label="Ảnh đại diện xem trước">
            {currentProfile.avatarDataUrl ? (
              <Image
                src={currentProfile.avatarDataUrl}
                alt="Ảnh đại diện"
                width={128}
                height={128}
                unoptimized
              />
            ) : (
              <span>{currentProfile.displayName.trim().charAt(0).toUpperCase() || "U"}</span>
            )}
          </div>
          <div>
            <h2>Ảnh đại diện</h2>
            <p>JPG, PNG hoặc WebP · tối đa 1 MB</p>
            <input
              className={styles.fileInput}
              id="profile-avatar"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
            />
            <label className={styles.fileButton} htmlFor="profile-avatar">
              Chọn ảnh
            </label>
            {currentProfile.avatarDataUrl && (
              <button
                className={styles.removeAvatar}
                type="button"
                onClick={() => {
                  setDraft((current) => ({ ...current, avatarDataUrl: null }));
                  setActionError("");
                  setSuccess("");
                }}
              >
                Xóa ảnh
              </button>
            )}
          </div>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <label htmlFor="profile-name">Tên hiển thị</label>
          <input
            id="profile-name"
            autoComplete="name"
            value={currentProfile.displayName}
            onChange={(event) =>
              setDraft((current) => ({ ...current, displayName: event.target.value }))
            }
            required
            minLength={1}
            maxLength={80}
          />

          <label htmlFor="profile-email">Email liên hệ</label>
          <input
            id="profile-email"
            type="email"
            autoComplete="email"
            value={currentProfile.email}
            onChange={(event) =>
              setDraft((current) => ({ ...current, email: event.target.value }))
            }
            required
            maxLength={254}
          />

          <label htmlFor="profile-bio">Giới thiệu</label>
          <textarea
            id="profile-bio"
            value={currentProfile.bio}
            onChange={(event) =>
              setDraft((current) => ({ ...current, bio: event.target.value }))
            }
            maxLength={300}
            rows={4}
            placeholder="Chia sẻ vài dòng về bạn"
          />
          <p className={styles.characterCount}>{currentProfile.bio.length}/300 ký tự</p>

          {error && <p className={styles.error} role="alert">{error}</p>}
          {success && <p className={styles.success} role="status">{success}</p>}
          <button className={styles.saveButton} type="submit" disabled={!ready}>
            {ready ? "Lưu thay đổi" : "Đang tải hồ sơ..."}
          </button>
        </form>

        <p className={styles.demoNote}>
          Đây là hồ sơ demo, chỉ được lưu trong trình duyệt này và không cập nhật tài khoản trên máy chủ.
        </p>
      </section>
    </div>
  );
}
