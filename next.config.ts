import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Admin and the rest of the app use client-side session stores; */
  /* Cache Components would prerender segment UI that is not available statically. */
  cacheComponents: false,
};

export default nextConfig;
