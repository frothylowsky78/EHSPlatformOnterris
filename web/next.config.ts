import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The EHS-manager app is authenticated and data-driven; nothing is
  // statically cached without an explicit opt-in.
  reactStrictMode: true,
};

export default nextConfig;
