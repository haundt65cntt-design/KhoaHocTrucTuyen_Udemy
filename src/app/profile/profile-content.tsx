"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { getCurrentUser } from "../../lib/auth-api";
import { saveStudentProfile, type StudentProfile } from "../../lib/profile-store";
import { useAuthSession } from "../../lib/use-auth-session";
import { useProfileStore } from "../../lib/use-profile-store";
import { getFriendlyApiErrorMessage } from "../../services/api";
import {
  becomeInstructor,
  getUserProfile,
  updateUserProfile,
  type BackendUserProfile,
} from "../../services/users-api";
import styles from "./profile.module.css";

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "HV";
  }
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function getRoleLabel(role: string): string {
  switch (role) {
    case "Admin":
      return "Quản trị viên (Admin)";
    case "GiangVien":
      return "Giảng viên (GiangVien)";
    default:
      return "Học viên (HocVien)";
  }
}

export default function ProfileContent() {
  const auth = useAuthSession();
  const { profile: localProfile, error: loadError } = useProfileStore();

  const [backendProfile, setBackendProfile] =
    useState<BackendUserProfile | null>(null);
  const [loadedForUserId, setLoadedForUserId] = useState<number | null>(null);
  const [serverLoadError, setServerLoadError] = useState("");
  const [draft, setDraft] = useState<StudentProfile | null>(null);
  const [avatarUrlInput, setAvatarUrlInput] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState("");

  useEffect(() => {
    if (auth.status !== "signed-in" || !auth.user) {
      return;
    }

    const userId = auth.user.id;
    let cancelled = false;

    getUserProfile()
      .then((data) => {
        if (cancelled) return;
        setBackendProfile(data);
        setServerLoadError("");
        setDraft(null);
        setAvatarUrlInput(null);
        saveStudentProfile({
          displayName: data.hoTen,
          email: data.email,
          bio: data.gioiThieu ?? "",
          avatarDataUrl: data.anhDaiDien ?? "",
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setServerLoadError(
          getFriendlyApiErrorMessage(err, "Không thể tải hồ sơ từ máy chủ."),
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedForUserId(userId);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [auth.status, auth.user]);

  const isLoadingServer =
    auth.status === "signed-in" &&
    Boolean(auth.user) &&
    loadedForUserId !== auth.user?.id &&
    !serverLoadError;

  const baseProfile: StudentProfile = backendProfile
    ? {
        displayName: backendProfile.hoTen,
        email: backendProfile.email,
        bio: backendProfile.gioiThieu ?? "",
        avatarDataUrl: backendProfile.anhDaiDien ?? "",
      }
    : localProfile ?? {
        displayName: auth.user?.name ?? "",
        email: auth.user?.email ?? "",
        bio: "",
        avatarDataUrl: "",
      };

  const currentProfile = draft ?? baseProfile;
  const currentAvatarUrl =
    avatarUrlInput !== null
      ? avatarUrlInput
      : currentProfile.avatarDataUrl ?? "";
  const currentRole =
    backendProfile?.vaiTro ?? auth.user?.role ?? "HocVien";

  const handleAvatarUrlChange = (nextUrl: string) => {
    setAvatarUrlInput(nextUrl);
    setDraft({
      ...currentProfile,
      avatarDataUrl: nextUrl,
    });
    setActionError("");
    setSaveMessage("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError("");
    setSaveMessage("");

    const trimmedName = currentProfile.displayName.trim();
    const trimmedAvatar = currentAvatarUrl.trim();
    const trimmedBio = currentProfile.bio.trim();

    if (trimmedName && !/\p{L}/u.test(trimmedName)) {
      setActionError("Họ tên phải chứa ít nhất một chữ cái.");
      return;
    }
    if (trimmedName.length > 100) {
      setActionError("Họ tên tối đa 100 ký tự.");
      return;
    }
    if (trimmedAvatar.length > 500) {
      setActionError("URL ảnh đại diện tối đa 500 ký tự.");
      return;
    }
    if (
      trimmedAvatar &&
      !/^https?:\/\/.+/i.test(trimmedAvatar)
    ) {
      setActionError("URL ảnh đại diện phải bắt đầu bằng http:// hoặc https://.");
      return;
    }
    if (trimmedBio.length > 1000) {
      setActionError("Giới thiệu bản thân tối đa 1000 ký tự.");
      return;
    }

    if (auth.status !== "signed-in") {
      try {
        saveStudentProfile({
          ...currentProfile,
          displayName: trimmedName,
          avatarDataUrl: trimmedAvatar,
          bio: trimmedBio,
        });
        setDraft(null);
        setSaveMessage("Đã lưu hồ sơ cục bộ.");
      } catch (saveError) {
        setActionError(
          saveError instanceof Error
            ? saveError.message
            : "Không thể lưu hồ sơ.",
        );
      }
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateUserProfile({
        hoTen: trimmedName || undefined,
        anhDaiDien: trimmedAvatar,
        gioiThieu: trimmedBio,
      });
      setBackendProfile(updated);
      setDraft(null);
      setAvatarUrlInput(null);
      saveStudentProfile({
        displayName: updated.hoTen,
        email: updated.email,
        bio: updated.gioiThieu ?? "",
        avatarDataUrl: updated.anhDaiDien ?? "",
      });
      setSaveMessage("Đã cập nhật hồ sơ cá nhân lên máy chủ.");
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(err, "Không thể cập nhật hồ sơ cá nhân."),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleBecomeInstructor = async () => {
    setActionError("");
    setUpgradeMessage("");
    setIsUpgrading(true);
    try {
      const result = await becomeInstructor();
      const refreshedUser = await getCurrentUser().catch(() => null);
      const updatedProfile = await getUserProfile().catch(() => null);
      if (updatedProfile) {
        setBackendProfile(updatedProfile);
      } else if (refreshedUser) {
        setBackendProfile((prev) =>
          prev
            ? { ...prev, vaiTro: refreshedUser.role, hoTen: refreshedUser.name }
            : prev,
        );
      }
      setUpgradeMessage(
        result.message ||
          "Đăng ký trở thành Giảng viên thành công! Bạn đã có thể tạo và quản lý khóa học.",
      );
    } catch (err) {
      setActionError(
        getFriendlyApiErrorMessage(
          err,
          "Không thể nâng cấp lên tài khoản Giảng viên.",
        ),
      );
    } finally {
      setIsUpgrading(false);
    }
  };

  if (loadError) {
    return <p className={styles.error}>{loadError}</p>;
  }

  return (
    <div className={styles.layout}>
      {auth.status === "signed-out" ? (
        <div className={styles.panel} style={{ marginBottom: 18 }}>
          <p className={styles.error}>
            Bạn chưa đăng nhập. Vui lòng{" "}
            <Link href="/login?redirect=/profile" style={{ fontWeight: 700 }}>
              đăng nhập
            </Link>{" "}
            để đồng bộ hồ sơ cá nhân với máy chủ.
          </p>
        </div>
      ) : null}

      <section className={styles.panel}>
        {isLoadingServer ? (
          <p className={styles.demoNote} style={{ marginTop: 0, borderTop: 0 }}>
            Đang tải hồ sơ cá nhân từ máy chủ...
          </p>
        ) : null}

        {serverLoadError ? (
          <p className={styles.error} style={{ marginBottom: 16 }}>
            {serverLoadError}
          </p>
        ) : null}

        <div className={styles.avatarSection}>
          <div className={styles.avatar}>
            {currentAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={currentAvatarUrl} alt="Ảnh đại diện hồ sơ" />
            ) : (
              getInitials(currentProfile.displayName || "HV")
            )}
          </div>
          <div>
            <h2>{currentProfile.displayName || "Người dùng Udemy"}</h2>
            <p>
              Vai trò: <strong>{getRoleLabel(currentRole)}</strong>
              {backendProfile?.trangThai
                ? ` · Trạng thái: ${backendProfile.trangThai}`
                : ""}
            </p>
            <p>
              Nhập URL ảnh đại diện (tối đa 500 ký tự, định dạng http/https).
            </p>
            {currentAvatarUrl ? (
              <button
                type="button"
                className={styles.removeAvatar}
                style={{ marginLeft: 0, marginTop: 6, paddingLeft: 0 }}
                onClick={() => handleAvatarUrlChange("")}
              >
                Xóa ảnh đại diện
              </button>
            ) : null}
          </div>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <label htmlFor="profile-name">Họ và tên</label>
          <input
            id="profile-name"
            type="text"
            maxLength={100}
            value={currentProfile.displayName}
            onChange={(event) => {
              setDraft({
                ...currentProfile,
                displayName: event.target.value,
              });
              setSaveMessage("");
            }}
            placeholder="Nhập họ tên hiển thị"
          />

          <label htmlFor="profile-email">Email tài khoản</label>
          <input
            id="profile-email"
            type="email"
            value={currentProfile.email}
            readOnly
            style={{ background: "#f7f9fa", color: "#6a6f73" }}
          />

          <label htmlFor="profile-avatar-url">URL ảnh đại diện</label>
          <input
            id="profile-avatar-url"
            type="url"
            maxLength={500}
            value={currentAvatarUrl}
            onChange={(event) => handleAvatarUrlChange(event.target.value)}
            placeholder="https://example.com/avatar.jpg"
          />

          <label htmlFor="profile-bio">Giới thiệu bản thân</label>
          <textarea
            id="profile-bio"
            rows={4}
            maxLength={1000}
            value={currentProfile.bio}
            onChange={(event) => {
              setDraft({
                ...currentProfile,
                bio: event.target.value,
              });
              setSaveMessage("");
            }}
            placeholder="Mục tiêu học tập, lĩnh vực quan tâm hoặc kinh nghiệm giảng dạy..."
          />
          <span className={styles.characterCount}>
            {currentProfile.bio.length}/1000
          </span>

          {actionError ? <p className={styles.error}>{actionError}</p> : null}
          {saveMessage ? (
            <p className={styles.success}>{saveMessage}</p>
          ) : null}

          <button
            type="submit"
            className={styles.saveButton}
            disabled={isSaving}
          >
            {isSaving ? "Đang lưu lên máy chủ..." : "Lưu hồ sơ"}
          </button>
        </form>

        {auth.status === "signed-in" ? (
          <div className={styles.demoNote}>
            {currentRole === "GiangVien" ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <span>
                  Tài khoản của bạn đang ở vai trò <strong>Giảng viên</strong>. Bạn có thể tạo và quản lý khóa học ngay.
                </span>
                <Link
                  href="/instructor/courses"
                  className={styles.fileButton}
                  style={{ marginTop: 0, textDecoration: "none" }}
                >
                  Vào trang Giảng viên
                </Link>
              </div>
            ) : currentRole === "Admin" ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <span>
                  Tài khoản quản trị viên (<strong>Admin</strong>).
                </span>
                <Link
                  href="/admin/dashboard"
                  className={styles.fileButton}
                  style={{ marginTop: 0, textDecoration: "none" }}
                >
                  Vào Admin Dashboard
                </Link>
              </div>
            ) : (
              <div>
                <p style={{ margin: "0 0 10px" }}>
                  Bạn muốn chia sẻ kiến thức và tạo khóa học trên Udemy? Đăng ký nâng cấp tài khoản ngay.
                </p>
                {upgradeMessage ? (
                  <p className={styles.success} style={{ marginBottom: 10 }}>
                    {upgradeMessage}
                  </p>
                ) : null}
                <button
                  type="button"
                  className={styles.fileButton}
                  style={{ marginTop: 0, background: "#fff" }}
                  disabled={isUpgrading}
                  onClick={handleBecomeInstructor}
                >
                  {isUpgrading
                    ? "Đang nâng cấp tài khoản..."
                    : "Đăng ký trở thành Giảng viên"}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
