import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "WardFlow — Coordination for Doctors",
  description: "Coordination app for the three biggest non-clinical pain points: leave, GL, and discharge.",
  keywords: ["WardFlow", "healthcare", "coordination", "leave", "GL", "discharge", "hospital", "Malaysia"],
  authors: [{ name: "In-house healthtech team" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  manifest: "/manifest.json",
  openGraph: {
    title: "WardFlow",
    description: "Coordination app for doctors",
    siteName: "WardFlow",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#5f8d75",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  // iOS PWA support — standalone when added to home screen
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "WardFlow",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
