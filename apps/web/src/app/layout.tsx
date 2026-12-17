import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "말하는 밤골목 | 오늘 밤 함께 여는 가게",
  description: "건대 달빛야장 옆 화양사거리 골목에서 자정까지 함께 여는 가게를 찾아보세요.",
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
