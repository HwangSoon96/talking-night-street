import type { Joined, Space } from "@/app/_shared/api/types";
import { handle, initialState, type MockResponse, type MockState } from "./engine";

type CallOptions = {
  token?: string;
  device?: string;
  body?: unknown;
  query?: Record<string, string>;
};
type Who = { token: string; device: string };

export type Reply = MockResponse & {
  body: {
    epoch: number;
    version: number;
    now: string;
    data: unknown;
    code?: string;
    message?: string;
  };
};

export function dataOf<T>(reply: Reply): T {
  return reply.body.data as T;
}

export class Harness {
  state: MockState = initialState();
  private requestCounter = 0;

  call(method: "GET" | "POST", path: string, options: CallOptions = {}): Reply {
    const headers = new Headers();
    if (options.token) headers.set("authorization", `Bearer ${options.token}`);
    headers.set("x-device-id", options.device ?? "dev-test");
    const query = new URLSearchParams(options.query ?? {});
    const { state, response } = handle(this.state, {
      method,
      path,
      query,
      body: options.body ?? null,
      headers,
    });
    this.state = state;
    return response as Reply;
  }

  write(path: string, who: Who, body: Record<string, unknown> = {}): Reply {
    this.requestCounter += 1;
    return this.call("POST", path, {
      token: who.token,
      device: who.device,
      body: { request_id: `req-${this.requestCounter}`, epoch: this.state.epoch, ...body },
    });
  }

  read(path: string, who: Who, query: Record<string, string> = {}): Reply {
    return this.call("GET", path, { token: who.token, device: who.device, query });
  }

  create(): { host: Who; invite: string } {
    const created = dataOf<Space>(this.call("POST", "/demo/spaces", { body: {} }));
    return {
      host: { token: created.host_token, device: "dev-host" },
      invite: created.guest_invite,
    };
  }

  join(invite: string, role: "guest" | "owner" | "office", device: string, shopId?: string): Who {
    const joined = dataOf<Joined>(
      this.call("POST", "/demo/join", { device, body: { invite, role, shop_id: shopId } }),
    );
    return { token: joined.role_token, device };
  }

  enter(role: "guest" | "owner" | "office", device: string, shopId?: string): Who {
    const invite =
      role === "owner"
        ? this.state.ownerInvites[shopId ?? ""]
        : role === "office"
          ? this.state.officeInvite
          : this.state.guestInvite;
    return this.join(invite, role, device, shopId);
  }

  step(host: Who, step: string): Reply {
    return this.write("/demo/step", host, { step });
  }
}
