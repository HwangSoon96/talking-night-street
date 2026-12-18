import type { Role, ShopId, Space } from "@/app/_shared/api/types";
import { createId } from "@/app/_shared/session/store";
import {
  deviceInUse,
  forbidden,
  invalidInput,
  invalidInvite,
  invalidShop,
  invalidSpace,
  invalidToken,
  unauthorized,
} from "./errors";
import { SHOP_ORDER } from "./night";
import { finishedReports } from "./report";
import { initialState, nextCounter, type MockState, type Token } from "./state";

function issueInvites(state: MockState, space: string): void {
  const code = (label: string) => `${space}.${label}-${nextCounter(state)}`;
  state.guestInvite = code("guest");
  state.officeInvite = code("office");
  state.ownerInvites = Object.fromEntries(SHOP_ORDER.map((shop) => [shop, code(`owner${shop}`)]));
}

export function createSpace(previous: MockState): MockState {
  const state = initialState();
  state.counter = previous.counter;
  const id = nextCounter(state);
  state.space = `demo${String(id).padStart(2, "0")}`;
  state.hostToken = `host-${id}`;
  issueInvites(state, state.space);
  state.tokens[state.hostToken] = { role: "host", shopId: null };
  return state;
}

export function resetSpace(previous: MockState): MockState {
  const state = initialState(previous.epoch + 1);
  state.counter = previous.counter;
  state.archive = finishedReports(previous);
  state.space = previous.space;
  state.hostToken = previous.hostToken;
  state.tokens = { [previous.hostToken]: { role: "host", shopId: null } };
  issueInvites(state, previous.space ?? "");
  return state;
}

export function spaceOf(state: MockState): Space {
  return {
    space: state.space ?? "",
    host_token: state.hostToken,
    guest_invite: state.guestInvite,
    owner_invites: state.ownerInvites,
    office_invite: state.officeInvite,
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
  if (!token) throw unauthorized();
  if (spaceId && spaceId !== state.space) throw invalidSpace();
  if (!known) throw invalidToken();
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

function expectedInvite(state: MockState, role: Role, shopId: ShopId | null): string | undefined {
  if (role === "owner") return shopId === null ? undefined : state.ownerInvites[shopId];
  return role === "office" ? state.officeInvite : state.guestInvite;
}

export function joinSpace(
  state: MockState,
  body: { invite?: unknown; role?: unknown; shop_id?: unknown },
  device: string,
) {
  const role = body.role;
  if (role !== "guest" && role !== "office" && role !== "owner") throw invalidInput("role");
  const shopId = body.shop_id === undefined || body.shop_id === null ? null : String(body.shop_id);
  if ((role === "owner") !== (shopId !== null)) throw invalidShop();
  if (shopId !== null && !SHOP_ORDER.includes(shopId)) throw invalidShop();
  if (!state.space || String(body.invite).split(".")[0] !== state.space) throw invalidSpace();
  const expected = expectedInvite(state, role, shopId);
  if (!expected || body.invite !== expected) throw invalidInvite();
  const deviceKey = `${device}|${role}`;
  if (deviceKey in state.devices && state.devices[deviceKey] !== shopId) throw deviceInUse();
  state.devices[deviceKey] = shopId;
  const token = `tok-${createId()}`;
  state.tokens[token] = { role, shopId };
  return { space: state.space, role_token: token, role, shop_id: shopId };
}
