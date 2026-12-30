"use client";

import React, { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { getAccessToken } from "../services/api";
import {
  isBackendApiUrl,
  isHlsUrl,
  toSafariHlsProxyUrl,
} from "../services/vod-api";

export type HlsVideoPlayerProps = {
  src: string;
  poster?: string;
  className?: string;
  ariaLabel?: string;
  initialPositionSec?: number;
  autoPlay?: boolean;
  onProgress?: (
    currentTime: number,
    duration: number,
    options?: { keepalive?: boolean },
  ) => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
};

type QualityLevel = {
  index: number;
  label: string;
};

export default function HlsVideoPlayer({
  src,
  poster,
  className,
  ariaLabel,
  initialPositionSec = 0,
  autoPlay = false,
  onProgress,
  onEnded,
  onError,
}: HlsVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastReportedAtRef = useRef<number>(0);
  const restoredPositionRef = useRef<boolean>(false);
  const onProgressRef = useRef(onProgress);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);
  const [levelsState, setLevelsState] = useState<{
    src: string;
    levels: QualityLevel[];
  }>({ src: "", levels: [] });
  const [selectedLevel, setSelectedLevel] = useState<number>(-1);
  const [playbackIssue, setPlaybackIssue] = useState<{
    src: string;
    message: string;
  } | null>(null);

  const levels = levelsState.src === src ? levelsState.levels : [];
  const visibleError = playbackIssue?.src === src ? playbackIssue.message : "";

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) {
      return;
    }

    restoredPositionRef.current = false;
    lastReportedAtRef.current = 0;

    if (isHlsUrl(src) && Hls.isSupported()) {
      let recoveredNetwork = false;
      let recoveredMedia = false;

      const hls = new Hls({
        enableWorker: true,
        xhrSetup(xhr, url) {
          if (isBackendApiUrl(url)) {
            const token = getAccessToken();
            if (token) {
              xhr.setRequestHeader("Authorization", `Bearer ${token}`);
            }
          }
        },
      });
      hlsRef.current = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        const nextLevels: QualityLevel[] = hls.levels.map((level, index) => ({
          index,
          label: level.height
            ? `${level.height}p`
            : `${Math.round(level.bitrate / 1000)} kbps`,
        }));
        setLevelsState({ src, levels: nextLevels });
        setSelectedLevel(-1);
        setPlaybackIssue(null);

        if (autoPlay) {
          void video.play().catch(() => {});
        }
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;

        if (
          data.type === Hls.ErrorTypes.NETWORK_ERROR &&
          !recoveredNetwork
        ) {
          recoveredNetwork = true;
          hls.startLoad();
          return;
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recoveredMedia) {
          recoveredMedia = true;
          hls.recoverMediaError();
          return;
        }

        const statusCode =
          data.response && typeof data.response.code === "number"
            ? data.response.code
            : undefined;
        const msg = statusCode
          ? `Không thể phát video HLS (HTTP ${statusCode}). Kiểm tra quyền truy cập hoặc kết nối mạng.`
          : "Không thể phát video HLS. Kiểm tra quyền truy cập hoặc kết nối mạng.";
        setPlaybackIssue({ src, message: msg });
        hls.destroy();
        onErrorRef.current?.(msg);
      });

      hls.loadSource(src);
      hls.attachMedia(video);

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    const playbackSrc =
      isHlsUrl(src) && isBackendApiUrl(src)
        ? toSafariHlsProxyUrl(src, getAccessToken())
        : src;

    video.src = playbackSrc;
    video.load();
    if (autoPlay) {
      void video.play().catch(() => {});
    }

    return () => {
      video.pause();
      video.removeAttribute("src");
    };
  }, [autoPlay, src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || initialPositionSec <= 0 || restoredPositionRef.current) {
      return;
    }
    if (video.readyState >= 1 && Number.isFinite(video.duration)) {
      restoredPositionRef.current = true;
      if (
        (video.duration === 0 || initialPositionSec < video.duration - 2) &&
        video.currentTime < 1
      ) {
        video.currentTime = initialPositionSec;
      }
    }
  }, [initialPositionSec]);

  useEffect(() => {
    const flushOnLeave = () => {
      const video = videoRef.current;
      if (!video || !onProgressRef.current) return;
      if (!Number.isFinite(video.duration) || video.duration < 0.1) return;
      if (video.currentTime <= 0) return;
      onProgressRef.current(video.currentTime, video.duration, {
        keepalive: true,
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushOnLeave();
      }
    };

    window.addEventListener("pagehide", flushOnLeave);
    window.addEventListener("beforeunload", flushOnLeave);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      flushOnLeave();
      window.removeEventListener("pagehide", flushOnLeave);
      window.removeEventListener("beforeunload", flushOnLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [src]);

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;

    if (!restoredPositionRef.current && initialPositionSec > 0) {
      restoredPositionRef.current = true;
      if (
        Number.isFinite(video.duration) &&
        (video.duration === 0 || initialPositionSec < video.duration - 2)
      ) {
        video.currentTime = initialPositionSec;
      }
    }
  };

  const handleLoadedData = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.videoWidth === 0 || video.videoHeight === 0) {
      const msg =
        "Trình duyệt không giải mã được hình ảnh của video này (thường do codec H.265/HEVC hoặc định dạng không hỗ trợ). Hãy chuyển video sang MP4 (H.264).";
      setPlaybackIssue({ src, message: msg });
      onErrorRef.current?.(msg);
      return;
    }

    setPlaybackIssue(null);
  };

  const reportProgress = (force: boolean) => {
    const video = videoRef.current;
    if (!video || !onProgressRef.current) return;
    if (!Number.isFinite(video.duration) || video.duration < 0.1) return;

    const now = Date.now();
    if (!force && now - lastReportedAtRef.current < 10000) {
      return;
    }

    lastReportedAtRef.current = now;
    onProgressRef.current(video.currentTime, video.duration);
  };

  const handleQualityChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextLevel = Number(event.target.value);
    setSelectedLevel(nextLevel);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = nextLevel;
    }
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
      }}
    >
      <video
        ref={videoRef}
        className={className}
        poster={poster}
        controls
        playsInline
        preload={src.startsWith("blob:") ? "auto" : "metadata"}
        aria-label={ariaLabel}
        style={{
          width: "100%",
          flex: 1,
          minHeight: 0,
          backgroundColor: "#000",
        }}
        onLoadedMetadata={handleLoadedMetadata}
        onLoadedData={handleLoadedData}
        onTimeUpdate={() => reportProgress(false)}
        onSeeked={() => reportProgress(true)}
        onPause={() => reportProgress(true)}
        onEnded={() => {
          reportProgress(true);
          onEndedRef.current?.();
        }}
        onError={() => {
          const video = videoRef.current;
          if (!video?.getAttribute("src") && !isHlsUrl(src)) {
            return;
          }
          const msg =
            "Không thể tải video. Kiểm tra định dạng MP4 (H.264), URL hoặc quyền truy cập.";
          setPlaybackIssue({ src, message: msg });
          onErrorRef.current?.(msg);
        }}
      >
        Trình duyệt của bạn không hỗ trợ phát video.
      </video>

      {visibleError && (
        <div
          role="alert"
          style={{
            padding: "8px 12px",
            background: "#fff4f4",
            color: "#8b1e1e",
            borderTop: "1px solid #f5c2c7",
            fontSize: "13px",
            textAlign: "left",
          }}
        >
          {visibleError}
        </div>
      )}

      {levels.length > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "8px",
            padding: "6px 10px",
            background: "#f7f9fa",
            color: "#1c1d1f",
            fontSize: "13px",
          }}
        >
          <label htmlFor="hls-quality-select">Chất lượng:</label>
          <select
            id="hls-quality-select"
            value={selectedLevel}
            onChange={handleQualityChange}
            style={{
              padding: "4px 8px",
              borderRadius: "4px",
              border: "1px solid #d1d7dc",
              background: "#fff",
              color: "#1c1d1f",
            }}
          >
            <option value={-1}>Tự động</option>
            {levels.map((level) => (
              <option key={level.index} value={level.index}>
                {level.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
