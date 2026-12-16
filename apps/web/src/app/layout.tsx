import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Alley Lights — 말하는 밤골목 (Kakao Map Live Demo)",
  description:
    "서울 야간 기회 Spike Map과 화양사거리 Alley Light Corridor & 2차 릴레이가 실제 카카오맵 위에서 동작하는 데모 앱",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="antialiased min-h-screen bg-[#0a0e17] text-[#eef2fa]">
        {children}
      </body>
    </html>
  );
}
