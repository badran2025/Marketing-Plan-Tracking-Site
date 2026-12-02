import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "مغسلة كلين | نظام متابعة خطة التقييمات والظهور على جوجل",
  description: "نظام تنفيذ ومتابعة واعتماد خطة تحسين التقييمات والظهور على جوجل - ديسمبر 2026",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
