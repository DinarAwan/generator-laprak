import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/components/AuthProvider";
import PwaInstallPrompt from "@/components/PwaInstallPrompt";
import iconPack from "@/public/pwa/favicon-for-app/manifest.json";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Auto-Laprak UAD — Generator Laporan Praktikum",
  description:
    "Otomatisasi pembuatan Laporan Praktikum Universitas Ahmad Dahlan. Live preview, format A4 resmi, export PDF instan.",
    icons: {
    icon: { url: "/laprakin.png", type: "image/png" },
    shortcut: "/laprakin.png",
    apple: { url: "/pwa/favicon-for-app/apple-icon.png", sizes: "180x180", type: "image/png" },
  },
  appleWebApp: { capable: true, title: iconPack.short_name },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          {children}
          <PwaInstallPrompt />
        </AuthProvider>
      </body>
    </html>
  );
}
