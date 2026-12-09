import type { Metadata, Viewport } from "next";
// Google Fonts, self-hosted so builds never depend on a third-party request
import "@fontsource-variable/cormorant-garamond/wght.css";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/manrope/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "AURELLE — Born beneath. Made to last.",
  description:
    "AURELLE natural diamond jewellery. Follow a diamond from its formation deep beneath the Earth to the ring on your hand.",
};

export const viewport: Viewport = { themeColor: "#101010" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
