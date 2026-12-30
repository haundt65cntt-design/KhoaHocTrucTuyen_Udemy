import { NextRequest, NextResponse } from "next/server";

const BACKEND_VOD_URL = (
  process.env.NEXT_PUBLIC_VOD_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://udemy-backend-zo4e.onrender.com"
).replace(/\/+$/, "");

function rewriteM3u8Line(
  line: string,
  baseDir: string,
  token: string,
): string {
  const trimmed = line.trim();
  if (!trimmed) return line;

  // Rewrite URI="..." inside #EXT-X-KEY or #EXT-X-MAP if present
  if (trimmed.startsWith("#")) {
    return line.replace(/URI="([^"]+)"/g, (_match, rawUri: string) => {
      const targetPath = rawUri.startsWith("/")
        ? rawUri
        : rawUri.startsWith("http")
          ? rawUri
          : `${baseDir}/${rawUri}`;
      if (targetPath.startsWith("http")) {
        return `URI="${rawUri}"`;
      }
      const cleanPath = targetPath.replace(/^\/+/, "");
      const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : "";
      return `URI="/api/vod-hls/${cleanPath}${tokenQuery}"`;
    });
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return line;
  }

  const targetPath = trimmed.startsWith("/")
    ? trimmed
    : `${baseDir}/${trimmed}`;
  const cleanPath = targetPath.replace(/^\/+/, "");
  const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : "";
  return `/api/vod-hls/${cleanPath}${tokenQuery}`;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const joinedPath = path.join("/");
  const token = request.nextUrl.searchParams.get("token") || "";

  const upstreamUrl = `${BACKEND_VOD_URL}/${joinedPath}`;
  const headers = new Headers();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const upstream = await fetch(upstreamUrl, {
    method: "GET",
    headers,
    cache: "no-store",
  });

  if (!upstream.ok) {
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") || "application/json",
      },
    });
  }

  const contentType = upstream.headers.get("content-type") || "";
  const isPlaylist =
    joinedPath.toLowerCase().endsWith(".m3u8") ||
    contentType.toLowerCase().includes("mpegurl");

  if (isPlaylist) {
    const text = await upstream.text();
    const lastSlash = joinedPath.lastIndexOf("/");
    const baseDir = lastSlash >= 0 ? `/${joinedPath.slice(0, lastSlash)}` : "";
    const rewritten = text
      .split(/\r?\n/)
      .map((line) => rewriteM3u8Line(line, baseDir, token))
      .join("\n");

    return new NextResponse(rewritten, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.apple.mpegurl",
        "Cache-Control": "no-store",
      },
    });
  }

  const buffer = await upstream.arrayBuffer();
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType || "video/mp2t",
      "Cache-Control": "no-store",
    },
  });
}
