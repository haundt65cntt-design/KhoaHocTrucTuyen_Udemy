import { ACCOUNT_CHANGE_EVENT, getCachedAuthUserId } from "./auth-api";

export type StudentProfile = {
  displayName: string;
  email: string;
  bio: string;
  avatarDataUrl: string | null;
};

export type ProfileSnapshot = {
  profile: StudentProfile | null;
  error: string | null;
  ready: boolean;
};

const STORAGE_KEY_PREFIX = "udemy-student-profile-v2";
const CHANGE_EVENT = "udemy-student-profile-change";
const SERVER_SNAPSHOT: ProfileSnapshot = {
  profile: null,
  error: null,
  ready: false,
};
let cachedRaw: string | null | undefined;
let cachedStorageKey: string | undefined;
let cachedReadError: string | null = null;
let cachedSnapshot = SERVER_SNAPSHOT;

function getStorageKey() {
  return `${STORAGE_KEY_PREFIX}:${getCachedAuthUserId() ?? "anonymous"}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidAvatarValue(value: unknown): value is string | null {
  if (value === null || value === "") {
    return true;
  }
  if (typeof value !== "string") {
    return false;
  }
  if (/^https?:\/\/.+/i.test(value)) {
    return value.length <= 2048;
  }
  return (
    value.length <= 1_500_000 &&
    /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(
      value,
    )
  );
}

function parseProfile(raw: string): StudentProfile {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("Dữ liệu hồ sơ trong trình duyệt không hợp lệ.");
  }

  if (
    !isRecord(value) ||
    typeof value.displayName !== "string" ||
    value.displayName.length > 100 ||
    typeof value.email !== "string" ||
    value.email.length > 254 ||
    typeof value.bio !== "string" ||
    value.bio.length > 1000 ||
    !isValidAvatarValue(value.avatarDataUrl)
  ) {
    throw new Error("Dữ liệu hồ sơ trong trình duyệt không đúng định dạng.");
  }

  return {
    displayName: value.displayName,
    email: value.email,
    bio: value.bio,
    avatarDataUrl: value.avatarDataUrl,
  };
}

export function getProfileSnapshot(): ProfileSnapshot {
  const storageKey = getStorageKey();
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(storageKey);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể đọc hồ sơ trong trình duyệt.";
    if (cachedReadError === message) {
      return cachedSnapshot;
    }
    cachedRaw = undefined;
    cachedReadError = message;
    cachedSnapshot = { profile: null, error: message, ready: true };
    return cachedSnapshot;
  }

  if (
    cachedReadError === null &&
    storageKey === cachedStorageKey &&
    raw === cachedRaw
  ) {
    return cachedSnapshot;
  }

  cachedReadError = null;
  cachedStorageKey = storageKey;
  cachedRaw = raw;
  if (raw === null) {
    cachedSnapshot = { profile: null, error: null, ready: true };
    return cachedSnapshot;
  }

  try {
    cachedSnapshot = {
      profile: parseProfile(raw),
      error: null,
      ready: true,
    };
  } catch (error) {
    cachedSnapshot = {
      profile: null,
      error:
        error instanceof Error
          ? error.message
          : "Không thể đọc hồ sơ trong trình duyệt.",
      ready: true,
    };
  }

  return cachedSnapshot;
}

export function subscribeToProfile(onProfileChange: () => void) {
  window.addEventListener("storage", onProfileChange);
  window.addEventListener(CHANGE_EVENT, onProfileChange);
  window.addEventListener(ACCOUNT_CHANGE_EVENT, onProfileChange);
  return () => {
    window.removeEventListener("storage", onProfileChange);
    window.removeEventListener(CHANGE_EVENT, onProfileChange);
    window.removeEventListener(ACCOUNT_CHANGE_EVENT, onProfileChange);
  };
}

export function saveStudentProfile(profile: StudentProfile): void {
  const normalizedProfile = {
    ...profile,
    displayName: profile.displayName.trim(),
    email: profile.email.trim(),
    bio: profile.bio.trim(),
  };

  if (
    normalizedProfile.displayName.length === 0 ||
    normalizedProfile.displayName.length > 100
  ) {
    throw new Error("Tên hiển thị phải có từ 1 đến 100 ký tự.");
  }
  if (
    normalizedProfile.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedProfile.email)
  ) {
    throw new Error("Vui lòng nhập địa chỉ email hợp lệ.");
  }
  if (normalizedProfile.bio.length > 1000) {
    throw new Error("Giới thiệu không được vượt quá 1000 ký tự.");
  }
  if (!isValidAvatarValue(normalizedProfile.avatarDataUrl)) {
    throw new Error("Ảnh đại diện không hợp lệ hoặc có dung lượng quá lớn.");
  }

  window.localStorage.setItem(
    getStorageKey(),
    JSON.stringify(normalizedProfile)
  );
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export async function fileToCompactImageDataUrl(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number } = {},
): Promise<string> {
  const maxWidth = options.maxWidth ?? 360;
  const maxHeight = options.maxHeight ?? 360;
  const quality = options.quality ?? 0.85;
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Không thể đọc tệp hình ảnh."));
      el.src = objectUrl;
    });

    const scale = Math.min(
      1,
      maxWidth / (img.width || maxWidth),
      maxHeight / (img.height || maxHeight),
    );
    const width = Math.max(1, Math.round((img.width || maxWidth) * scale));
    const height = Math.max(1, Math.round((img.height || maxHeight) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Trình duyệt không hỗ trợ xử lý hình ảnh.");
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function fetchServerUserAvatar(
  userId: number | string,
): Promise<string> {
  if (typeof window === "undefined") {
    return "";
  }
  try {
    const res = await fetch(
      `/api/user-avatar/${encodeURIComponent(String(userId))}`,
      { cache: "no-store" },
    );
    if (!res.ok) return "";
    const data = (await res.json()) as { avatarDataUrl?: unknown };
    return typeof data.avatarDataUrl === "string" ? data.avatarDataUrl : "";
  } catch {
    return "";
  }
}

export async function syncServerUserAvatar(
  userId: number | string,
  avatarDataUrl: string | null,
): Promise<void> {
  if (typeof window === "undefined") {
    return;
  }
  try {
    await fetch(`/api/user-avatar/${encodeURIComponent(String(userId))}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        avatarDataUrl: avatarDataUrl || "",
        clear: !avatarDataUrl,
      }),
    });
  } catch {
    // Bỏ qua nếu server cache tạm thời không phản hồi
  }
}
