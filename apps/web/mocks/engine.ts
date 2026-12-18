import { MockError } from "./errors";
import {
  asBody,
  authedRoute,
  checkEpoch,
  envelope,
  failure,
  type AuthedContext,
  type Body,
  type Context,
  type MockRequest,
  type MockResponse,
} from "./routes";
import { authenticate, createSpace, joinSpace, requireRole, resetSpace, spaceOf } from "./space";
import { initialState, type MockState } from "./state";

export { initialState };
export type { MockRequest, MockResponse, MockState };

function dedupeKey(request: MockRequest, body: Body): string | null {
  const id = body.request_id;
  return request.method === "POST" && typeof id === "string" ? `${request.path}|${id}` : null;
}

function run(state: MockState, request: MockRequest): MockResponse {
  const body = asBody(request.body);
  const ctx: Context = { state, request, body };
  if (request.path === "/health") return { status: 200, body: { status: "ok" } };
  if (request.method === "POST" && request.path === "/demo/join") {
    return envelope(
      state,
      joinSpace(state, body, request.headers.get("x-device-id") ?? "device-unknown"),
    );
  }
  const auth = authenticate(state, request.headers);
  const authed: AuthedContext = { ...ctx, auth };
  const key = dedupeKey(request, body);
  if (key) {
    checkEpoch(authed);
    const replay = state.handled[key];
    if (replay) return replay as MockResponse;
  }
  const outcome = authedRoute(authed, request.path);
  const response = envelope(state, outcome.data, outcome.status);
  if (key) state.handled[key] = response;
  return response;
}

function reset(
  state: MockState,
  request: MockRequest,
): { state: MockState; response: MockResponse } {
  const auth = authenticate(state, request.headers);
  requireRole(auth, "host");
  checkEpoch({ state, request, body: asBody(request.body), auth });
  const fresh = resetSpace(state);
  const data = {
    epoch: fresh.epoch,
    phase: fresh.phase,
    guest_invite: fresh.guestInvite,
    owner_invites: fresh.ownerInvites,
    office_invite: fresh.officeInvite,
  };
  return { state: fresh, response: envelope(fresh, data) };
}

export function handle(
  state: MockState,
  request: MockRequest,
): { state: MockState; response: MockResponse } {
  if (request.method === "POST" && request.path === "/demo/spaces") {
    const created = createSpace(state);
    return { state: created, response: envelope(created, spaceOf(created), 201) };
  }
  const draft: MockState = JSON.parse(JSON.stringify(state));
  try {
    if (request.method === "POST" && request.path === "/demo/reset") return reset(draft, request);
    return { state: draft, response: run(draft, request) };
  } catch (error) {
    if (error instanceof MockError) return { state, response: failure(error) };
    throw error;
  }
}
