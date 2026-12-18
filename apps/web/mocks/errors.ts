import type { ErrorCode } from "@/app/_shared/api/types";

export class MockError extends Error {
  status: number;
  code: ErrorCode | string;

  constructor(status: number, code: ErrorCode | string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const unauthorized = (message = "unknown token") =>
  new MockError(401, "UNAUTHORIZED", message);
export const invalidInvite = () => new MockError(403, "INVALID_INVITE", "INVALID_INVITE");
export const invalidShop = () => new MockError(400, "INVALID_SHOP", "INVALID_SHOP");
export const invalidSpace = () => new MockError(403, "INVALID_SPACE", "INVALID_SPACE");
export const invalidToken = () => new MockError(403, "INVALID_TOKEN", "INVALID_TOKEN");
export const deviceInUse = () => new MockError(409, "DEVICE_IN_USE", "DEVICE_IN_USE");
export const forbidden = (role: string) =>
  new MockError(403, "FORBIDDEN_ROLE", `${role} cannot use this`);
export const staleEpoch = () => new MockError(409, "STALE_EPOCH", "space was reset");
export const staleVersion = (current: number) =>
  new MockError(409, "STALE_VERSION", `current version ${current}`);
export const guideStopped = () =>
  new MockError(409, "GUIDE_STOPPED", "residents asked to stop guiding");
export const shopUnavailable = () => new MockError(409, "SHOP_UNAVAILABLE", "SHOP_UNAVAILABLE");
export const invalidTransition = (current: string, requested: string) =>
  new MockError(422, "INVALID_TRANSITION", `${current} -> ${requested}`);
export const invalidInput = (message: string) => new MockError(422, "VALIDATION", message);
export const notFound = (message: string) => new MockError(404, "NOT_FOUND", message);
export const nightNotFound = () =>
  new MockError(404, "NIGHT_NOT_FOUND", "no finished report for this night and epoch");
export const actionUnavailable = () =>
  new MockError(403, "ACTION_UNAVAILABLE", "ACTION_UNAVAILABLE");
export const alreadyResponded = () => new MockError(409, "ALREADY_RESPONDED", "ALREADY_RESPONDED");
export const pledgeClosed = () => new MockError(400, "PLEDGE_CLOSED", "PLEDGE_CLOSED");
export const invalidPhase = () => new MockError(400, "INVALID_PHASE", "INVALID_PHASE");
export const duplicateRequest = () => new MockError(409, "DUPLICATE_REQUEST", "DUPLICATE_REQUEST");
export const noConfirmedShops = () =>
  new MockError(400, "NO_CONFIRMED_SHOPS", "NO_CONFIRMED_SHOPS");
