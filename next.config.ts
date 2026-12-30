import type { NextConfig } from "next";

const BACKEND_API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "https://udemy-backend-zo4e.onrender.com"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  /* Admin and the rest of the app use client-side session stores; */
  /* Cache Components would prerender segment UI that is not available statically. */
  cacheComponents: false,
  allowedDevOrigins: [
    "192.168.2.17",
    "192.168.2.*",
    "192.168.*",
    "localhost",
    "127.0.0.1",
  ],
  async rewrites() {
    return [
      {
        source: "/backend-proxy/:path*",
        destination: `${BACKEND_API_URL}/:path*`,
      },
      {
        source: "/vod/:path*",
        destination: `${BACKEND_API_URL}/vod/:path*`,
      },
    ];
  },
};

export default nextConfig;
