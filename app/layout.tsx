import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import { Suspense } from "react";
import "@/styles/app.css";

import { EvalNavLink } from "@/components/eval-nav-link";
import { IconRail, Sidebar } from "@/components/nav";
import { SafeguardBanner, SafeguardPanel } from "@/components/safeguards";
import { SiteHeader } from "@/components/site-header";

const interTight = Inter_Tight({ subsets: ["latin", "latin-ext"], variable: "--font-inter-tight" });

export const metadata: Metadata = {
  title: "CareDesk",
  description: "Support chat for an online shop. The agent opens requests; a staff member approves them.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#ece7df",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={interTight.variable}>
      {/* h-dvh, not min-h-dvh: the conversation scrolls inside the page so the message box stays in view. */}
      <body className="flex h-dvh p-2 md:p-5">
        <div className="dotted flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line shadow-[0_8px_30px_rgb(0_0_0/0.04)]">
          <SiteHeader />
          <div className="flex min-h-0 flex-1">
            <IconRail />
            <Sidebar
              testPages={
                <Suspense fallback={null}>
                  <EvalNavLink />
                </Suspense>
              }
            >
              <Suspense fallback={null}>
                <SafeguardPanel />
              </Suspense>
            </Sidebar>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <Suspense fallback={null}>
                <SafeguardBanner />
              </Suspense>
              {children}
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
