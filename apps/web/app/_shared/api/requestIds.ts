import { useRef } from "react";
import { createId } from "@/app/_shared/session/store";

export function useRequestIds() {
  const failed = useRef<{ signature: string; id: string } | null>(null);
  return {
    idFor(variables: unknown): { id: string; signature: string } {
      const signature = JSON.stringify(variables ?? null);
      const id = failed.current?.signature === signature ? failed.current.id : createId();
      return { id, signature };
    },
    rememberFailure(signature: string, id: string) {
      failed.current = { signature, id };
    },
    forget() {
      failed.current = null;
    },
  };
}
