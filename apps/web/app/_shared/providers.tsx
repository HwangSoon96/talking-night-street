"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { domMax, LazyMotion, MotionConfig } from "motion/react";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Fragment, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { API_MODE } from "./api/client";
import { makeQueryClient } from "./api/queryClient";
import { MockBoundary } from "./mocking/MockBoundary";

const ApiBoundary = API_MODE === "mock" ? MockBoundary : Fragment;

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => makeQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <NuqsAdapter>
        <LazyMotion features={domMax} strict>
          <MotionConfig reducedMotion="user">
            <ApiBoundary>{children}</ApiBoundary>
            <Toaster position="top-center" />
          </MotionConfig>
        </LazyMotion>
      </NuqsAdapter>
    </QueryClientProvider>
  );
}
