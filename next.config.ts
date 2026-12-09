import type { NextConfig } from "next";

// GitHub Pages serves plain files, so the deploy workflow builds a static export.
// Locally (`npm run dev` / `npm run build` / `npm start`) none of this applies.
const isExport = process.env.STATIC_EXPORT === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: { root: __dirname },
  ...(isExport && {
    output: "export",
    trailingSlash: true,
    basePath,
    // static hosting has no image optimiser; the loader only adds the base path
    images: { loader: "custom", loaderFile: "./lib/image-loader.ts" },
  }),
};

export default nextConfig;
