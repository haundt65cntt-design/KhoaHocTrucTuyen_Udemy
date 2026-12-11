"use client";

import React, { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { getAccessToken } from "../services/api";
import { isBackendApiUrl, isHlsUrl } from "../services/vod-api";

export type HlsVideoPlayerProps = {
  src: string;
  poster?: string;
  className?: string;
  ariaLabel?: string;
  initialPositionSec?: number;
  autoPlay?: boolean;
  onProgress?: (currentTime: number, duration: number) => void;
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
  onError,
}: HlsVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastReportedAtRef = useRef<number>(0);
  const restoredPositionRef = useRef<boolean>(false);
  const onProgressRef = useRef(onProgress);
  const onErrorRef = useRef(onError);
  const [levels, setLevels] = useState<QualityLevel[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number>(-1);

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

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
        setLevels(nextLevels);
        setSelectedLevel(-1);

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

        hls.destroy();
        onErrorRef.current?.(
          "Không thể phát video HLS. Kiểm tra quyền truy cập hoặc kết nối mạng.",
        );
      });

      hls.loadSource(src);
      hls.attachMedia(video);

      return () => {
        setLevels([]);
        setSelectedLevel(-1);
        hls.destroy();
        hlsRef.current = null;
      };
    }

    video.src = src;
    if (autoPlay) {
      void video.play().catch(() => {});
    }

    return () => {
      video.removeAttribute("src");
      video.load();
    };
  }, [autoPlay, src]);

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video || restoredPositionRef.current) return;
    restoredPositionRef.current = true;

    if (
      initialPositionSec > 0 &&
      Number.isFinite(video.duration) &&
      (video.duration === 0 || initialPositionSec < video.duration - 2)
    ) {
      video.currentTime = initialPositionSec;
    }
  };

  const reportProgress = (force: boolean) => {
    const video = videoRef.current;
    if (!video || !onProgressRef.current) return;
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;

    const now = Date.now();
    if (!force && now - lastReportedAtRef.current < 5000) {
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
    <div>
      <video
        ref={videoRef}
        className={className}
        poster={poster}
        controls
        playsInline
        preload="metadata"
        aria-label={ariaLabel}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={() => reportProgress(false)}
        onPause={() => reportProgress(true)}
        onEnded={() => reportProgress(true)}
        onError={() =>
          onErrorRef.current?.(
            "Không thể tải video. Kiểm tra URL, định dạng và quyền truy cập của nguồn.",
          )
        }
      >
        Trình duyệt của bạn không hỗ trợ phát video.
      </video>

      {levels.length > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "8px",
            marginTop: "8px",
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
