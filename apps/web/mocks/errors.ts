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
export const forbidden = (role: string) =>
  new MockError(403, "FORBIDDEN_ROLE", `${role} cannot use this`);
export const staleEpoch = () => new MockError(409, "STALE_EPOCH", "space was reset");
export const staleVersion = (current: number) =>
  new MockError(409, "STALE_VERSION", `current version ${current}`);
export const guideStopped = () =>
  new MockError(409, "GUIDE_STOPPED", "residents asked to stop guiding");
export const invalidTransition = (current: string, requested: string) =>
  new MockError(422, "INVALID_TRANSITION", `${current} -> ${requested}`);
export const invalidInput = (message: string) => new MockError(422, "VALIDATION", message);
export const notFound = (message: string) => new MockError(404, "NOT_FOUND", message);
