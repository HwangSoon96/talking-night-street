import { ApiError, request } from "@/app/_shared/api/client";
import type {
  Envelope,
  Joined,
  Owner,
  Reset,
  Role,
  ShopState,
  Snapshot,
  Step,
} from "@/app/_shared/api/types";
import { createId, DEMO_OWNER_SHOP, inviteFor, useSession } from "@/app/_shared/session/store";
import { joinOneAtATime, readSharedSession } from "@/app/_shared/session/sharedSession";
import { GUEST_FROM } from "./JoinQr";
import {
  ALTERNATIVE_SHOP,
  crowdUp,
  losesRecord,
  PLEDGED_NEED,
  planScene,
  type SceneAction,
  type SceneId,
} from "./scenes";

type Player = "host" | "owner" | "guest";

async function joinUnlessReplaced(role: Player, rejected?: string): Promise<void> {
  const book = readSharedSession();
  if (canPlay(role) && book.sessions[role]?.token !== rejected) return;
  const shopId = role === "owner" ? DEMO_OWNER_SHOP : null;
  const joined = await request<Joined>("POST", "/demo/join", {
    credentials: { spaceId: book.spaceId ?? "", deviceId: book.deviceId, token: "" },
    body: { invite: inviteFor(book, role, shopId ?? undefined) ?? "", role, shop_id: shopId },
  });
  useSession.getState().saveSession(role, joined.data.space, {
    token: joined.data.role_token,
    shopId: joined.data.shop_id,
  });
}

function joinAs(role: Player, rejected?: string): Promise<void> {
  return joinOneAtATime(() => joinUnlessReplaced(role, rejected));
}

function canPlay(role: Player): boolean {
  const session = useSession.getState().sessions[role as Role];
  return Boolean(session) && (role !== "owner" || session?.shopId === DEMO_OWNER_SHOP);
}

function isExpiredToken(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.code === "INVALID_TOKEN");
}

async function send<T>(
  role: Player,
  method: "GET" | "POST",
  path: string,
  body?: Record<string, unknown>,
): Promise<Envelope<T>> {
  if (role !== "host" && !canPlay(role)) await joinAs(role);
  const payload = body && { request_id: createId(), ...body };
  const attempt = (token: string) => {
    const { spaceId, deviceId } = useSession.getState();
    return request<T>(method, path, {
      credentials: { spaceId: spaceId ?? "", deviceId, token },
      body: payload,
    });
  };
  const tokenNow = () => useSession.getState().sessions[role]?.token ?? "";
  const used = tokenNow();
  try {
    return await attempt(used);
  } catch (error) {
    if (role === "host" || !isExpiredToken(error)) throw error;
    if (tokenNow() === used || !canPlay(role)) await joinAs(role, used);
    return attempt(tokenNow());
  }
}

async function readOwner() {
  return send<Owner>("owner", "GET", "/owner");
}

async function changeShop(state: ShopState) {
  const owner = await readOwner();
  return send("owner", "POST", "/shop-state", {
    epoch: owner.epoch,
    expected_version: owner.version,
    state,
  });
}

async function pledge() {
  const owner = await readOwner();
  const { shop, cost } = owner.data;
  return send("owner", "POST", "/pledge", {
    epoch: owner.epoch,
    expected_version: owner.version,
    need: PLEDGED_NEED,
    last_order: shop.last_order,
    cost,
    perk: shop.perk,
  });
}

async function act(action: SceneAction, epoch: number): Promise<number> {
  const step = (name: Step) => send("host", "POST", "/demo/step", { epoch, step: name });
  const link = (name: "select" | "route" | "arrive", shopId: string) =>
    send("guest", "POST", "/link", { epoch, step: name, from: GUEST_FROM, to_shop: shopId });
  switch (action) {
    case "reset": {
      const reset = await send<Reset>("host", "POST", "/demo/reset", { epoch });
      useSession.getState().resetSpace(reset.data);
      return reset.epoch;
    }
    case "pledge":
      return (await pledge()).epoch;
    case "settle":
    case "open":
    case "finish":
    case "crowd":
      return (await step(action)).epoch;
    case "shopOpen":
      return (await changeShop("open")).epoch;
    case "shopFull":
      return (await changeShop("full")).epoch;
    case "guestSelects":
      return (await link("select", DEMO_OWNER_SHOP)).epoch;
    case "guestGoesElsewhere":
      await link("select", ALTERNATIVE_SHOP);
      return (await link("route", ALTERNATIVE_SHOP)).epoch;
    case "guestArrives":
      return (await link("arrive", ALTERNATIVE_SHOP)).epoch;
  }
}

export async function playScene(id: SceneId): Promise<Envelope<Snapshot>> {
  const start = await send<Snapshot>("host", "GET", "/demo/state");
  let epoch = start.epoch;
  for (const action of planScene(start.data, id)) epoch = await act(action, epoch);
  return send<Snapshot>("host", "GET", "/demo/state");
}

export async function startOver(): Promise<Envelope<Snapshot>> {
  const current = await send<Snapshot>("host", "GET", "/demo/state");
  return losesRecord(current.data, planScene(current.data, "hello")) ? playScene("hello") : current;
}

export async function raiseCrowd(): Promise<void> {
  const { data, epoch } = await send<Snapshot>("host", "GET", "/demo/state");
  if (data.phase !== "operating" || data.stopped) return;
  for (const action of crowdUp(data)) await act(action, epoch);
}

export async function endNightAfterArrival(): Promise<Envelope<Snapshot>> {
  const { data, epoch } = await send<Snapshot>("host", "GET", "/demo/state");
  if (data.phase === "operating") await act("guestArrives", epoch);
  return playScene("end");
}
