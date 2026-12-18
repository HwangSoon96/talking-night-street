import type { Role, ShopId, Space } from "@/app/_shared/api/types";
import { forbidden, invalidInput, unauthorized } from "./errors";
import { DEFAULT_OWNER_SHOP, SHOP_ORDER } from "./night";
import { initialState, nextCounter, type MockState, type Token } from "./state";

export function createSpace(previous: MockState): MockState {
  const state = initialState();
  state.counter = previous.counter;
  const id = nextCounter(state);
  state.space = `demo${String(id).padStart(2, "0")}`;
  state.hostToken = `host-${id}`;
  state.guestInvite = `invite-${id}`;
  state.tokens[state.hostToken] = { role: "host", shopId: null };
  return state;
}

export function resetSpace(previous: MockState): MockState {
  const state = initialState(previous.epoch + 1);
  state.counter = previous.counter;
  state.space = previous.space;
  state.hostToken = previous.hostToken;
  state.tokens = previous.tokens;
  state.guestInvite = `invite-${nextCounter(state)}`;
  return state;
}

export function spaceOf(state: MockState): Space {
  return {
    space: state.space ?? "",
    host_token: state.hostToken,
    guest_invite: state.guestInvite,
    night: state.night,
    phase: state.phase,
  };
}

export type Auth = { token: string; role: Role; shopId: ShopId | null; device: string };

export function authenticate(state: MockState, headers: Headers): Auth {
  const header = headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  const known: Token | undefined = state.tokens[token];
  const spaceId = headers.get("x-space-id");
  if (!known || (spaceId && state.space && spaceId !== state.space)) throw unauthorized();
  return {
    token,
    role: known.role,
    shopId: known.shopId,
    device: headers.get("x-device-id") ?? "device-unknown",
  };
}

export function requireRole(auth: Auth, ...roles: Role[]): void {
  if (!roles.includes(auth.role)) throw forbidden(auth.role);
}

export function joinSpace(
  state: MockState,
  body: { invite?: unknown; role?: unknown; shop_id?: unknown },
) {
  if (!state.space || body.invite !== state.guestInvite) throw unauthorized("invalid invite");
  const role = body.role;
  if (role !== "guest" && role !== "office" && role !== "owner") throw invalidInput("role");
  const shopId = role === "owner" ? String(body.shop_id ?? DEFAULT_OWNER_SHOP) : null;
  if (shopId !== null && !SHOP_ORDER.includes(shopId)) throw invalidInput("shop_id");
  const token = `tok-${nextCounter(state)}`;
  state.tokens[token] = { role, shopId };
  return { space: state.space, role_token: token, role, shop_id: shopId };
}
