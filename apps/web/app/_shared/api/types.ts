import type { components } from "./schema";

type Schemas = components["schemas"];

export type Envelope<T> = { epoch: number; version: number; now: string; data: T };

export type Role = "host" | "owner" | "guest" | "office";
export type ShopId = string;
export type Phase = Schemas["Snapshot"]["phase"];
export type ShopState = Schemas["Changed"]["state"];
export type Step = Schemas["Step"]["step"];
export type LinkStep = Schemas["Link"]["step"];

export type OwnerInvites = Record<string, string>;
type InviteFields = { owner_invites?: OwnerInvites; office_invite?: string };

export type Space = Schemas["Space"] & InviteFields;
export type Joined = Schemas["Joined"];
export type Reset = Schemas["Reset"] & InviteFields;
export type Snapshot = Schemas["Snapshot"];
export type Progress = Schemas["Progress"];
export type Shop = Schemas["Shop"];
export type Cost = Schemas["Cost"];
export type Pledge = Schemas["Pledge"];
export type Estimate = Schemas["Estimate"];
export type Changed = Schemas["Changed"];
export type Item = Schemas["Item"];
export type Guide = Schemas["Guide"];
export type SearchResult = Schemas["Results"];
export type Linked = Schemas["Linked"];
export type Outcome = Schemas["Outcome"];
export type Reply = Schemas["Reply"];
export type Message = Schemas["Message"];
export type Messages = Schemas["Messages"];
export type Answer = Schemas["Answer"] & { fallback?: boolean };
export type ShopSummary = Schemas["ShopSummary"];

export type GuideStatus = "active" | "stopped" | "not_operating" | "outside_hours" | "blocked";

export type Owner = Schemas["Owner"] & {
  stopped?: boolean;
  rainy?: boolean;
  confirmed_ids?: string[];
};

export type TimelineEvent = {
  at: string;
  type: "unmet" | "route" | "arrive" | "alternative_arrive";
  shop_id: string;
  reason: "full" | "soldout" | "closed" | null;
};

export type Timeline = {
  from: string;
  to: string;
  shops: { id: string; last_order: string; open_spans: { from: string; to: string | null }[] }[];
  events: TimelineEvent[];
};

export type Report = Schemas["Report"] & { timeline?: Timeline };

export type ErrorCode =
  | "STALE_VERSION"
  | "STALE_EPOCH"
  | "GUIDE_STOPPED"
  | "SHOP_UNAVAILABLE"
  | "INVALID_TRANSITION"
  | "FORBIDDEN_ROLE"
  | "UNAUTHORIZED"
  | "INVALID_INVITE"
  | "INVALID_SHOP"
  | "INVALID_TOKEN"
  | "DEVICE_IN_USE"
  | "ACTION_UNAVAILABLE"
  | "ALREADY_RESPONDED"
  | "PLEDGE_CLOSED"
  | "INVALID_PHASE"
  | "DUPLICATE_REQUEST"
  | "NO_CONFIRMED_SHOPS"
  | "NETWORK"
  | "HTTP_ERROR";
