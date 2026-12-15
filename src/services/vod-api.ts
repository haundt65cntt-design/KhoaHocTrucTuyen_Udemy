import { API_URL, apiRequest } from "./api";

export type VideoStatus = "UPLOADING" | "PROCESSING" | "READY" | "FAILED";

export type UploadUrlResponse = {
  uploadUrl: string;
  rawKey: string;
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
};

export type LessonProgressResponse = {
  lastPositionSec?: number;
  watchedPercent?: number;
  isCompleted?: boolean;
};

export function resolvePlaybackManifestUrl(manifestUrl: string): string {
  if (manifestUrl.startsWith("/")) {
    return `${API_URL}${manifestUrl}`;
  }
  return manifestUrl;
}

export function isHlsUrl(url: string): boolean {
  const normalized = url.trim().toLowerCase();
  return (
    normalized.includes(".m3u8") ||
    normalized.includes("/vod/lessons/") && normalized.includes("/hls/")
  );
}

export function isBackendApiUrl(url: string): boolean {
  if (url.startsWith("/")) {
    return true;
  }
  return url.startsWith(`${API_URL}/`) || url === API_URL;
}

export async function requestLessonUploadUrl(
  lessonId: string | number,
  input: {
    fileName?: string;
    contentType?: string;
    fileSize?: number;
  } = {},
): Promise<UploadUrlResponse> {
  return apiRequest<UploadUrlResponse>(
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
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader(
      "Content-Type",
      file.type || "application/octet-stream",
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
  return apiRequest<ProcessVideoResponse>(
    `/vod/lessons/${encodeURIComponent(String(lessonId))}/process`,
    {
      method: "POST",
      body: input ? JSON.stringify(input) : undefined,
    },
  );
}

export async function getLessonPlayback(
  lessonId: string | number,
): Promise<PlaybackResponse> {
  return apiRequest<PlaybackResponse>(
    `/vod/lessons/${encodeURIComponent(String(lessonId))}/playback`,
    {
      method: "GET",
    },
  );
}

export async function saveLessonProgress(
  lessonId: string | number,
  input: {
    currentTime: number;
    duration: number;
  },
): Promise<LessonProgressResponse> {
  return apiRequest<LessonProgressResponse>(
    `/vod/lessons/${encodeURIComponent(String(lessonId))}/progress`,
    {
      method: "POST",
      body: JSON.stringify({
        currentTime: Math.max(0, Math.floor(input.currentTime)),
        duration: Math.max(0, Math.floor(input.duration)),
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
  const { uploadUrl, rawKey } = await requestLessonUploadUrl(input.lessonId, {
    fileName: input.file.name,
    contentType: input.file.type || "video/mp4",
    fileSize: input.file.size,
  });

  await uploadFileToPresignedUrl(uploadUrl, input.file, input.onProgress);

  input.onStatusChange?.("PROCESSING");
  await processLessonVideo(input.lessonId, {
    rawKey,
    durationSeconds: input.durationSeconds,
  });

  return { rawKey };
}
