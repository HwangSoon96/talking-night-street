import type { Cost, LinkStep, Snapshot, Step } from "@/app/_shared/api/types";
import {
  forbidden,
  invalidInput,
  MockError,
  nightNotFound,
  pledgeClosed,
  staleEpoch,
  staleVersion,
} from "./errors";
import { guestChat, messagesFor, recordLink, respondToMessage, searchGuide } from "./guest";
import { buildGuide } from "./guide";
import {
  applyStep,
  changeShopState,
  progressOf,
  restPledge,
  savePledge,
  settlementOf,
  type PledgeDraft,
} from "./operations";
import { costOf, estimate, ownerChat, ownerView, shopView } from "./owner";
import { arrivalCodeOf } from "./night";
import { breakEvenTarget } from "./pledge";
import { finishedReports, officeReport, shopSummary } from "./report";
import { salesOutcome } from "./rules";
import { requireRole, type Auth } from "./space";
import { shopList, type MockState, type ShopRecord } from "./state";

export type MockRequest = {
  method: "GET" | "POST";
  path: string;
  query: URLSearchParams;
  body: unknown;
  headers: Headers;
};
export type MockResponse = { status: number; body: unknown };

export type Body = Record<string, unknown>;
export type Outcome = { data: unknown; status?: number };
export type Context = { state: MockState; request: MockRequest; body: Body };
export type AuthedContext = Context & { auth: Auth };

const CHAT_LIMIT = 300;
const STEPS: Step[] = ["settle", "open", "finish", "rain", "stop", "crowd", "wait"];

export function envelope(state: MockState, data: unknown, status = 200): MockResponse {
  return { status, body: { epoch: state.epoch, version: state.version, now: state.now, data } };
}

export function failure(error: MockError): MockResponse {
  return { status: error.status, body: { code: error.code, message: error.message } };
}

export function asBody(raw: unknown): Body {
  return typeof raw === "object" && raw !== null ? (raw as Body) : {};
}

function text(body: Body, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || value === "") throw invalidInput(`${key} is required`);
  return value;
}

function num(body: Body, key: string): number {
  const value = body[key];
  if (typeof value !== "number" || !Number.isFinite(value))
    throw invalidInput(`${key} must be a number`);
  return value;
}

function ownShop(state: MockState, auth: Auth): ShopRecord {
  const shop = auth.shopId ? state.shops[auth.shopId] : undefined;
  if (!shop) throw forbidden(auth.role);
  return shop;
}

export function checkEpoch(ctx: AuthedContext): void {
  if (typeof ctx.body.epoch === "number" && ctx.body.epoch !== ctx.state.epoch) throw staleEpoch();
}

function checkVersion(ctx: AuthedContext): void {
  const expected = ctx.body.expected_version;
  if (typeof expected !== "number" || expected !== ctx.state.version)
    throw staleVersion(ctx.state.version);
}

function draftOf(body: Body): PledgeDraft {
  const cost = body.cost as Cost | undefined;
  if (!cost) throw invalidInput("cost is required");
  const perk = typeof body.perk === "string" ? body.perk : null;
  return { need: num(body, "need"), last_order: text(body, "last_order"), cost, perk };
}

function snapshot(state: MockState): Snapshot {
  return {
    ...progressOf(state),
    night: state.night,
    expected_count: state.phase === "collecting" ? settlementOf(state).count : null,
    pledged_ids: shopList(state)
      .filter((shop) => shop.pledge)
      .map((shop) => shop.id),
    shops: shopList(state).map(shopView),
    guide_codes: ["Y01"],
    arrival_codes: Object.fromEntries(
      shopList(state).map((shop) => [shop.id, arrivalCodeOf(shop.id)]),
    ),
  };
}

function stepOf(body: Body): Step {
  const step = body.step;
  if (!STEPS.includes(step as Step)) throw invalidInput("step");
  return step as Step;
}

function demoRoutes(ctx: AuthedContext, path: string): Outcome | null {
  const { state, auth } = ctx;
  if (path === "/demo/state") {
    requireRole(auth, "host");
    return { data: snapshot(state) };
  }
  if (path === "/demo/step") {
    requireRole(auth, "host");
    checkEpoch(ctx);
    return { data: applyStep(state, stepOf(ctx.body)) };
  }
  return null;
}

function ownerRoutes(ctx: AuthedContext, path: string): Outcome | null {
  const { state, auth } = ctx;
  if (path === "/owner") {
    requireRole(auth, "owner");
    return { data: ownerView(state, ownShop(state, auth)) };
  }
  if (path === "/pledge/preview") {
    requireRole(auth, "owner");
    return { data: estimate(state, ownShop(state, auth), draftOf(ctx.body), false) };
  }
  if (path === "/pledge") {
    requireRole(auth, "owner");
    checkEpoch(ctx);
    checkVersion(ctx);
    if (state.phase !== "collecting") throw pledgeClosed();
    const shop = ownShop(state, auth);
    const draft = draftOf(ctx.body);
    savePledge(state, shop, draft);
    return { data: estimate(state, shop, draft, true) };
  }
  if (path === "/pledge/rest") {
    requireRole(auth, "owner");
    checkEpoch(ctx);
    checkVersion(ctx);
    if (state.phase !== "collecting") throw pledgeClosed();
    restPledge(state, ownShop(state, auth));
    return { data: { resting: true } };
  }
  if (path === "/shop-state") {
    requireRole(auth, "owner");
    checkEpoch(ctx);
    checkVersion(ctx);
    const requested = text(ctx.body, "state");
    return { data: changeShopState(state, ownShop(state, auth), requested as ShopRecord["state"]) };
  }
  if (path === "/sales") {
    requireRole(auth, "owner");
    checkEpoch(ctx);
    const shop = ownShop(state, auth);
    const low = num(ctx.body, "low");
    const high = num(ctx.body, "high");
    state.sales[shop.id] = { low, high };
    return { data: { outcome: salesOutcome(low, high, breakEvenTarget(costOf(shop))) } };
  }
  if (path === "/turned-away") {
    requireRole(auth, "owner");
    checkEpoch(ctx);
    const delta = num(ctx.body, "delta");
    state.turnedAway = Math.max(0, state.turnedAway + delta);
    return { data: { total: state.turnedAway } };
  }
  return null;
}

function agentRoutes(ctx: AuthedContext, path: string): Outcome | null {
  const { state, auth } = ctx;
  if (!path.startsWith("/agent/")) return null;
  requireRole(auth, "owner", "guest");
  if (path === "/agent/messages") {
    const after = Number(ctx.request.query.get("after") ?? 0) || 0;
    return { data: messagesFor(state, auth, after) };
  }
  checkEpoch(ctx);
  if (path === "/agent/chat") {
    const message = text(ctx.body, "text");
    if (message.length > CHAT_LIMIT) throw invalidInput("text is too long");
    return {
      data:
        auth.role === "owner"
          ? ownerChat(state, ownShop(state, auth), message)
          : guestChat(state, auth.device, message),
    };
  }
  if (path === "/agent/respond") {
    return {
      data: respondToMessage(state, auth, text(ctx.body, "message_id"), text(ctx.body, "action")),
    };
  }
  return null;
}

function finishedReport(state: MockState, night: string, epoch: number) {
  const found = finishedReports(state).find((row) => row.night === night && row.epoch === epoch);
  if (!found) throw nightNotFound();
  return found.report;
}

function guestRoutes(ctx: AuthedContext, path: string): Outcome | null {
  const { state, auth } = ctx;
  if (path === "/guide") {
    const from = ctx.request.query.get("from") ?? "Y01";
    const kind = ctx.request.query.get("kind") ?? "any";
    return { data: buildGuide(state, { from, kind }) };
  }
  if (path === "/search") {
    checkEpoch(ctx);
    return {
      data: searchGuide(state, auth.device, text(ctx.body, "from"), text(ctx.body, "kind")),
    };
  }
  if (path === "/link") {
    checkEpoch(ctx);
    const step = text(ctx.body, "step") as LinkStep;
    return {
      data: recordLink(state, auth.device, step, text(ctx.body, "from"), text(ctx.body, "to_shop")),
    };
  }
  if (path === "/night-reports") {
    requireRole(auth, "office", "host");
    return {
      data: { items: finishedReports(state).map(({ epoch, night }) => ({ epoch, night })) },
    };
  }
  if (path === "/night-summary") {
    requireRole(auth, "owner", "office", "host");
    const night = ctx.request.query.get("night");
    if (!night) throw invalidInput("night is required");
    const epoch = ctx.request.query.get("epoch");
    if (epoch !== null) {
      requireRole(auth, "office", "host");
      return { data: finishedReport(state, night, Number(epoch)) };
    }
    return {
      data:
        auth.role === "owner" ? shopSummary(state, ownShop(state, auth).id) : officeReport(state),
    };
  }
  return null;
}

export function authedRoute(ctx: AuthedContext, path: string): Outcome {
  const outcome =
    demoRoutes(ctx, path) ??
    ownerRoutes(ctx, path) ??
    agentRoutes(ctx, path) ??
    guestRoutes(ctx, path);
  if (!outcome) throw new MockError(404, "NOT_FOUND", path);
  return outcome;
}
