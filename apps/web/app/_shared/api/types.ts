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

export type Space = Omit<Schemas["Space"], keyof InviteFields> & InviteFields;
export type Joined = Schemas["Joined"];
export type Reset = Omit<Schemas["Reset"], keyof InviteFields> & InviteFields;
export type Snapshot = Omit<Schemas["Snapshot"], "pledged_ids"> & { pledged_ids?: ShopId[] };
export type Progress = Schemas["Progress"];
export type Shop = Schemas["Shop"];
export type Cost = Schemas["Cost"];
export type Pledge = Schemas["Pledge"];
export type Estimate = Schemas["Estimate"];
export type Rested = Schemas["Rested"];
export type Changed = Schemas["Changed"];
export type Item = Schemas["Item"];
export type Guide = Schemas["Guide"];
export type SearchResult = Schemas["Results"];
export type Linked = Schemas["Linked"];
export type Outcome = Schemas["Outcome"];
export type Reply = Schemas["Reply"];
export type Message = Schemas["Message"];
export type Messages = Schemas["Messages"];
export type Answer = Schemas["Answer"];
export type ShopSummary = Schemas["ShopSummary"];

export type GuideStatus = "active" | "stopped" | "not_operating" | "outside_hours" | "blocked";

export type Owner = Schemas["Owner"];

export type TimelineEvent = Schemas["TimelineEvent"];
export type Timeline = Schemas["Timeline"];
export type Report = Schemas["Report"];

export type FinishedNight = Schemas["FinishedNight"];
export type ReportArchive = Schemas["ReportArchive"];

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
  | "INVALID_SPACE"
  | "INVALID_TOKEN"
  | "DEVICE_IN_USE"
  | "ACTION_UNAVAILABLE"
  | "ALREADY_RESPONDED"
  | "PLEDGE_CLOSED"
  | "INVALID_PHASE"
  | "DUPLICATE_REQUEST"
  | "NO_CONFIRMED_SHOPS"
  | "NIGHT_NOT_FOUND"
  | "NETWORK"
  | "HTTP_ERROR";
