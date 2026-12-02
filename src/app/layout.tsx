import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "مغسلة كلين | متابعة خطة التقييمات والظهور على جوجل", description: "تنفيذ ومتابعة واعتماد خطة ديسمبر 2026" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
