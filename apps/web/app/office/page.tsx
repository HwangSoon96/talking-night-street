import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionGate } from "@/app/_shared/session/SessionGate";
import { LoadingScreen } from "@/app/_shared/ui";
import OfficeScreen from "./OfficeScreen";

export const metadata: Metadata = { title: "상인회 밤 기록, 말하는 밤골목" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <SessionGate role="office">
        <OfficeScreen />
      </SessionGate>
    </Suspense>
  );
}
