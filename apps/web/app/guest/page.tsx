import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionGate } from "@/app/_shared/session/SessionGate";
import { LoadingScreen, PageTransition } from "@/app/_shared/ui";
import GuestScreen from "./GuestScreen";

export const metadata: Metadata = { title: "손님, 말하는 밤골목" };

export default function Page() {
  return (
    <PageTransition>
      <Suspense fallback={<LoadingScreen />}>
        <SessionGate role="guest">
          <GuestScreen />
        </SessionGate>
      </Suspense>
    </PageTransition>
  );
}
