import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionGate } from "@/app/_shared/session/SessionGate";
import { LoadingScreen } from "@/app/_shared/ui";
import { OwnerScreen } from "./OwnerScreen";

export const metadata: Metadata = { title: "사장님, 말하는 밤골목" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <SessionGate role="owner">
        <OwnerScreen />
      </SessionGate>
    </Suspense>
  );
}
