import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import { NuqsAdapter } from "nuqs/adapters/react";
import type { ReactElement } from "react";
import { makeQueryClient } from "@/app/_shared/api/queryClient";
import type { Joined, Role, Space } from "@/app/_shared/api/types";
import { request } from "@/app/_shared/api/client";
import {
  DEMO_OWNER_SHOP,
  inviteFor,
  useSession,
  type SessionState,
} from "@/app/_shared/session/store";

type RenderOptions = { url?: string; session?: Partial<SessionState> };

export function renderApp(
  ui: ReactElement,
  options: RenderOptions = {},
): RenderResult & { user: UserEvent; queryClient: QueryClient } {
  if (options.url) window.history.replaceState(null, "", options.url);
  if (options.session) useSession.setState(options.session);
  const queryClient = makeQueryClient({ retry: false });
  const user = userEvent.setup();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <NuqsAdapter>
        <LazyMotion features={domAnimation} strict>
          <MotionConfig reducedMotion="user">{ui}</MotionConfig>
        </LazyMotion>
      </NuqsAdapter>
    </QueryClientProvider>,
  );
  return Object.assign(result, { user, queryClient });
}

export async function signInAs(role: Role, shopId?: string): Promise<void> {
  if (!useSession.getState().spaceId) {
    const created = await request<Space>("POST", "/demo/spaces", {
      credentials: { spaceId: "", deviceId: useSession.getState().deviceId, token: "" },
      body: {},
    });
    useSession.getState().openSpace(created.data);
  }
  if (role === "host") return;
  const book = useSession.getState();
  const shop = role === "owner" ? (shopId ?? DEMO_OWNER_SHOP) : null;
  const joined = await request<Joined>("POST", "/demo/join", {
    credentials: { spaceId: book.spaceId ?? "", deviceId: book.deviceId, token: "" },
    body: { invite: inviteFor(book, role, shop ?? undefined) ?? "", role, shop_id: shop },
  });
  useSession.getState().saveSession(role, joined.data.space, {
    token: joined.data.role_token,
    shopId: joined.data.shop_id,
  });
}
