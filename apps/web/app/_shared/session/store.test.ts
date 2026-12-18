import { describe, expect, it } from "vitest";
import type { Space } from "@/app/_shared/api/types";
import { inviteFor, useSession } from "./store";

const space: Space = {
  space: "sp1",
  host_token: "host-tok",
  guest_invite: "inv1",
  owner_invites: { N: "own-N", S: "own-S", C: "own-C", H: "own-H" },
  office_invite: "off1",
  night: "2026-12-25",
  phase: "collecting",
};

describe("session store", () => {
  it("공간을 열면 사회자 세션과 초대 코드를 저장한다", () => {
    useSession.getState().openSpace(space);

    const state = useSession.getState();
    expect(state.spaceId).toBe("sp1");
    expect(state.guestInvite).toBe("inv1");
    expect(state.sessions.host).toEqual({ token: "host-tok", shopId: null });
  });

  it("공간을 열면 사장님 가게별 초대 코드와 상인회 초대 코드도 저장한다", () => {
    useSession.getState().openSpace(space);

    const state = useSession.getState();
    expect(state.ownerInvites).toEqual(space.owner_invites);
    expect(state.officeInvite).toBe("off1");
  });

  it("역할에 맞는 초대 코드를 고른다", () => {
    useSession.getState().openSpace(space);
    const book = useSession.getState();

    expect(inviteFor(book, "guest")).toBe("inv1");
    expect(inviteFor(book, "office")).toBe("off1");
    expect(inviteFor(book, "owner", "S")).toBe("own-S");
    expect(inviteFor(book, "owner")).toBeNull();
    expect(inviteFor(book, "owner", "Z")).toBeNull();
  });

  it("owner_invites와 office_invite가 없는 응답이면 손님 초대 코드로 되돌아간다", () => {
    useSession
      .getState()
      .openSpace({ ...space, owner_invites: undefined, office_invite: undefined });
    const book = useSession.getState();

    expect(inviteFor(book, "office")).toBe("inv1");
    expect(inviteFor(book, "owner", "H")).toBe("inv1");
  });

  it("초기화하면 사회자 세션만 남기고 새 초대 코드를 저장한다", () => {
    const { openSpace, saveSession, resetSpace } = useSession.getState();
    openSpace(space);
    saveSession("guest", "sp1", { token: "g", shopId: null });
    saveSession("owner", "sp1", { token: "o", shopId: "H" });
    saveSession("office", "sp1", { token: "f", shopId: null });

    resetSpace({
      epoch: 2,
      phase: "collecting",
      guest_invite: "inv2",
      owner_invites: { H: "own-H2" },
      office_invite: "off2",
    });

    const state = useSession.getState();
    expect(state.sessions).toEqual({ host: { token: "host-tok", shopId: null } });
    expect(state.guestInvite).toBe("inv2");
    expect(state.ownerInvites).toEqual({ H: "own-H2" });
    expect(state.officeInvite).toBe("off2");
  });

  it("같은 공간에는 역할 세션을 더하고 다른 공간이면 이전 세션을 버린다", () => {
    const { openSpace, saveSession } = useSession.getState();
    openSpace(space);
    saveSession("guest", "sp1", { token: "g", shopId: null });
    expect(Object.keys(useSession.getState().sessions).sort()).toEqual(["guest", "host"]);

    saveSession("owner", "sp2", { token: "o", shopId: "N" });

    const state = useSession.getState();
    expect(state.spaceId).toBe("sp2");
    expect(state.sessions).toEqual({ owner: { token: "o", shopId: "N" } });
    expect(state.guestInvite).toBeNull();
  });

  it("clear는 기기 번호와 밝기를 남기고 공간과 세션만 지운다", () => {
    const { openSpace, toggleLight, clear } = useSession.getState();
    const deviceId = useSession.getState().deviceId;
    openSpace(space);
    toggleLight();

    clear();

    const state = useSession.getState();
    expect(state.spaceId).toBeNull();
    expect(state.guestInvite).toBeNull();
    expect(state.sessions).toEqual({});
    expect(state.deviceId).toBe(deviceId);
    expect(state.light).toBe(true);
  });

  it("localStorage에 night-street.session 키로 저장한다", () => {
    useSession.getState().openSpace(space);

    const saved = JSON.parse(window.localStorage.getItem("night-street.session") ?? "{}");
    expect(saved.state.spaceId).toBe("sp1");
    expect(saved.state.deviceId).toBe(useSession.getState().deviceId);
  });

  it("다른 탭에서 저장하면 storage 이벤트로 다시 읽는다", async () => {
    window.localStorage.setItem(
      "night-street.session",
      JSON.stringify({ state: { spaceId: "other-tab", light: true }, version: 0 }),
    );

    window.dispatchEvent(new StorageEvent("storage", { key: "night-street.session" }));

    await expect.poll(() => useSession.getState().spaceId).toBe("other-tab");
  });
});
