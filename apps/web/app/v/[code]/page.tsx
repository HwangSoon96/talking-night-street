import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionGate } from "@/app/_shared/session/SessionGate";
import { LoadingScreen, PageTransition } from "@/app/_shared/ui";
import { ArrivalScreen } from "./ArrivalScreen";
import { arrivalShop } from "./arrivalShop";
import { UnknownCode } from "./UnknownCode";

export const metadata: Metadata = { title: "도착 확인, 말하는 밤골목" };

export function generateStaticParams() {
  return ["N", "S", "C", "H"].map((code) => ({ code }));
}

async function Visit({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!arrivalShop(code)) return <UnknownCode />;
  return (
    <SessionGate role="guest">
      <ArrivalScreen code={code} />
    </SessionGate>
  );
}

export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return (
    <PageTransition>
      <Suspense fallback={<LoadingScreen />}>
        <Visit params={params} />
      </Suspense>
    </PageTransition>
  );
}
