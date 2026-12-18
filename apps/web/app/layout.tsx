import type { Metadata, Viewport } from "next";
import { Providers } from "@/app/_shared/providers";
import "@/app/_shared/ui/tokens.css";

const PRETENDARD =
  "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";

export const metadata: Metadata = {
  title: "말하는 밤골목",
  description: "야장 손님을 영업 중인 이웃 골목 가게로 연결합니다",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#0b1a4a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href={PRETENDARD} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
