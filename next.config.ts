import type { NextConfig } from "next";

const config: NextConfig = {
  // Keluaran statis di out/: tanpa server, API route, atau middleware.
  output: "export",
  reactStrictMode: true,
};

export default config;
