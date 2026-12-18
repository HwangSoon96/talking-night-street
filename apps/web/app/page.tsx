import type { Metadata } from "next";
import { Suspense } from "react";
import { Landing } from "@/app/_console/Landing";
import { LoadingScreen, PageTransition } from "@/app/_shared/ui";

export const metadata: Metadata = { title: "말하는 밤골목" };

export default function Page() {
  return (
    <PageTransition>
      <Suspense fallback={<LoadingScreen />}>
        <Landing />
      </Suspense>
    </PageTransition>
  );
}
