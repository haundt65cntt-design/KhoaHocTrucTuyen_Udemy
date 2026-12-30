import {
  API_URL,
  VOD_API_URL,
  apiRequest,
  resolveRuntimeApiBaseUrl,
} from "./api";

async function vodRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  try {
    return await apiRequest<T>(endpoint, options, VOD_API_URL);
  } catch (error) {
    const isNetworkError =
      error instanceof TypeError ||
      (error instanceof Error && error.message === "Failed to fetch");
    if (isNetworkError && VOD_API_URL !== API_URL) {
      return apiRequest<T>(endpoint, options, API_URL);
    }
    throw error;
  }
}

export type VideoStatus = "UPLOADING" | "PROCESSING" | "READY" | "FAILED";

export type UploadUrlResponse = {
  uploadUrl: string;
  rawKey: string;
  method?: string;
  contentType?: string;
  expiresIn?: number;
};

export type ProcessVideoResponse = {
  status?: VideoStatus;
  videoStatus?: VideoStatus;
  message?: string;
};

export type PlaybackResponse = {
  manifestUrl: string | null;
  videoStatus: VideoStatus;
  lastPositionSec: number;
  durationSeconds?: number;
  lessonName?: string;
  percentWatched?: number;
  completed?: boolean;
};

export type LessonProgressResponse = {
  lastPositionSec?: number;
  watchedPercent?: number;
  percentWatched?: number;
  isCompleted?: boolean;
  completed?: boolean;
};

export type TestR2Response = {
  success: boolean;
  message?: string;
  bucket?: string;
};

export function resolvePlaybackManifestUrl(manifestUrl: string): string {
  const baseUrl = resolveRuntimeApiBaseUrl(VOD_API_URL);
  if (manifestUrl.startsWith("/backend-proxy/")) {
    return manifestUrl;
  }
  if (manifestUrl.startsWith("/")) {
    return `${baseUrl}${manifestUrl}`;
  }
  if (
    baseUrl === "/backend-proxy" &&
    (manifestUrl.startsWith(`${VOD_API_URL}/`) ||
      manifestUrl.startsWith(`${API_URL}/`))
  ) {
    const stripped = manifestUrl
      .replace(VOD_API_URL, "")
      .replace(API_URL, "");
    return `/backend-proxy${stripped.startsWith("/") ? stripped : `/${stripped}`}`;
  }
  return manifestUrl;
}

export function isHlsUrl(url: string): boolean {
  const normalized = url.trim().toLowerCase();

  return (
    normalized.includes(".m3u8") ||
    (normalized.includes("/vod/lessons/") &&
      normalized.includes("/hls/"))
  );
}

export function isBackendApiUrl(url: string): boolean {
  if (url.startsWith("/") || url.startsWith("/backend-proxy/")) {
    return true;
  }

  if (typeof window !== "undefined") {
    const origin = window.location.origin;
    if (
      url.startsWith(`${origin}/backend-proxy/`) ||
      url.startsWith(`${origin}/vod/`)
    ) {
      return true;
    }
  }

  return (
    url.startsWith(`${VOD_API_URL}/`) ||
    url === VOD_API_URL ||
    url.startsWith(`${API_URL}/`) ||
    url === API_URL
  );
}

export function toSafariHlsProxyUrl(
  url: string,
  token: string | null,
): string {
  let path = url;
  if (path.startsWith("/backend-proxy/")) {
    path = path.slice("/backend-proxy".length);
  } else if (path.startsWith(`${VOD_API_URL}/`)) {
    path = path.slice(VOD_API_URL.length);
  } else if (path.startsWith(`${API_URL}/`)) {
    path = path.slice(API_URL.length);
  }
  const cleanPath = path.replace(/^\/+/, "");
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  return `/api/vod-hls/${cleanPath}${query}`;
}

export async function requestLessonUploadUrl(
  lessonId: string | number,
  input: {
    fileName?: string;
    contentType?: string;
    fileSize?: number;
  } = {},
): Promise<UploadUrlResponse> {
  return vodRequest<UploadUrlResponse>(
    `/vod/lessons/${encodeURIComponent(String(lessonId))}/upload-url`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function uploadFileToPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
  contentType?: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader(
      "Content-Type",
      contentType || file.type || "video/mp4",
    );

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }

      reject(
        new Error(`Upload video lên R2 thất bại (HTTP ${xhr.status}).`),
      );
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Không thể upload video lên Cloudflare R2. Kiểm tra CORS hoặc kết nối mạng.",
        ),
      );
    };

    xhr.send(file);
  });
}

export async function processLessonVideo(
  lessonId: string | number,
  input?: {
    rawKey?: string;
    durationSeconds?: number;
  },
): Promise<ProcessVideoResponse> {
  return vodRequest<ProcessVideoResponse>(
    `/vod/lessons/${encodeURIComponent(String(lessonId))}/process`,
    {
      method: "POST",
      body: input ? JSON.stringify(input) : undefined,
    },
  );
}

type RawPlaybackResponse = {
  manifestUrl?: string | null;
  playbackUrl?: string | null;
  videoStatus?: VideoStatus;
  lastPositionSec?: number;
  durationSeconds?: number;
  duration?: number;
  lessonName?: string;
  progress?: {
    lastPositionSec?: number;
    percentWatched?: number;
    completed?: boolean;
  };
};

export async function testR2Connection(): Promise<TestR2Response> {
  return vodRequest<TestR2Response>("/vod/test-r2", {
    method: "GET",
  });
}

export async function getLessonPlayback(
  lessonId: string | number,
): Promise<PlaybackResponse> {
  const raw = await vodRequest<RawPlaybackResponse>(
    `/vod/lessons/${encodeURIComponent(String(lessonId))}/playback`,
    {
      method: "GET",
      cache: "no-store",
    },
  );

  const rawCompleted =
    (raw as { completed?: boolean; isCompleted?: boolean }).completed ??
    (raw as { isCompleted?: boolean }).isCompleted ??
    raw.progress?.completed;
  const rawPercent =
    (raw as { percentWatched?: number; watchedPercent?: number }).percentWatched ??
    (raw as { watchedPercent?: number }).watchedPercent ??
    raw.progress?.percentWatched;

  return {
    manifestUrl: raw.manifestUrl ?? raw.playbackUrl ?? null,
    videoStatus: raw.videoStatus ?? "UPLOADING",
    lastPositionSec:
      raw.lastPositionSec ?? raw.progress?.lastPositionSec ?? 0,
    durationSeconds: raw.durationSeconds ?? raw.duration,
    lessonName: raw.lessonName,
    percentWatched: rawPercent,
    completed: rawCompleted,
  };
}

export async function saveLessonProgress(
  lessonId: string | number,
  input: {
    currentTime: number;
    duration: number;
    keepalive?: boolean;
  },
): Promise<LessonProgressResponse> {
  if (!Number.isFinite(input.duration) || input.duration < 0.1) {
    return {};
  }

  const currentTime = Math.max(
    0,
    Math.round(
      (Number.isFinite(input.currentTime) ? input.currentTime : 0) * 100,
    ) / 100,
  );

  const duration = Math.max(
    0.1,
    Math.round(input.duration * 100) / 100,
  );

  return vodRequest<LessonProgressResponse>(
    `/vod/lessons/${encodeURIComponent(String(lessonId))}/progress`,
    {
      method: "POST",
      keepalive: Boolean(input.keepalive),
      body: JSON.stringify({
        currentTime,
        duration,
      }),
    },
  );
}

export async function uploadAndProcessLessonVideo(input: {
  lessonId: string | number;
  file: File;
  durationSeconds?: number;
  onStatusChange?: (status: VideoStatus) => void;
  onProgress?: (percent: number) => void;
}): Promise<{ rawKey: string }> {
  input.onStatusChange?.("UPLOADING");

  const uploadMeta = await requestLessonUploadUrl(input.lessonId, {
    fileName: input.file.name,
    contentType: input.file.type || "video/mp4",
    fileSize: input.file.size,
  });

  await uploadFileToPresignedUrl(
    uploadMeta.uploadUrl,
    input.file,
    input.onProgress,
    uploadMeta.contentType || "video/mp4",
  );

  input.onStatusChange?.("PROCESSING");

  await processLessonVideo(input.lessonId, {
rawKey: uploadMeta.rawKey,
    durationSeconds: input.durationSeconds,
  });

  return { rawKey: uploadMeta.rawKey };
}