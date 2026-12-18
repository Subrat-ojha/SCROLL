import type { Metadata, Viewport } from "next";
import {
  Fraunces,
  Inter,
  JetBrains_Mono,
  Noto_Serif_Oriya,
} from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import { BASE_PATH } from "@/lib/base-path";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  axes: ["opsz", "SOFT", "WONK"],
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const odia = Noto_Serif_Oriya({
  subsets: ["latin", "oriya"],
  variable: "--font-odia",
  display: "swap",
  weight: "variable",
});

export const metadata: Metadata = {
  title: {
    default: "SCROLL — a little more curious every day",
    template: "%s · SCROLL",
  },
  description:
    "Short, sourced facts for curious minds. Read something interesting every day, save what you love, and never see the same card twice.",
  applicationName: "SCROLL",
  manifest: `${BASE_PATH}/manifest.webmanifest`,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SCROLL",
  },
  formatDetection: { telephone: false },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black-translucent",
    "apple-mobile-web-app-title": "SCROLL",
  },
  icons: {
    icon: [
      { url: `${BASE_PATH}/icons/icon.svg`, type: "image/svg+xml" },
      {
        url: `${BASE_PATH}/icons/icon-192.png`,
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: `${BASE_PATH}/icons/icon-512.png`,
        sizes: "512x512",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: `${BASE_PATH}/icons/apple-touch-icon.png`,
        sizes: "180x180",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0b0c",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable} ${mono.variable} ${odia.variable}`}
    >
      <body className="font-sans antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
