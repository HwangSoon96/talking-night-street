import { describe, expect, it } from "vitest";
import type { Owner, Report, ReportArchive } from "@/app/_shared/api/types";
import { dataOf, Harness } from "./harness";

const NIGHT = "2026-12-25";

function confirmNight(h: Harness, host: ReturnType<Harness["create"]>["host"]) {
  const owner = h.enter("owner", "dev-owner", "H");
  const { cost } = dataOf<Owner>(h.read("/owner", owner));
  const pledge = { need: 3, last_order: "23:30", cost, perk: "음료 1잔" };
  h.write("/pledge", owner, { ...pledge, expected_version: h.state.version });
  expect(h.step(host, "settle").status).toBe(200);
}

function finishedOnce() {
  const h = new Harness();
  const { host } = h.create();
  const guest = h.enter("guest", "dev-guest");
  confirmNight(h, host);
  h.step(host, "open");
  h.write("/link", guest, { step: "route", from: "Y01", to_shop: "N" });
  h.write("/link", guest, { step: "arrive", from: "Y01", to_shop: "N" });
  expect(h.step(host, "finish").status).toBe(200);
  return { h, host };
}

describe("지난 보고서", () => {
  it("초기화한 뒤에도 끝난 회차의 수치를 그대로 돌려준다", () => {
    const { h, host } = finishedOnce();
    const office = h.enter("office", "dev-office");
    const before = dataOf<Report>(h.read("/night-summary", office, { night: NIGHT }));
    h.write("/demo/reset", host);

    const reopened = h.enter("office", "dev-office");
    const list = dataOf<ReportArchive>(h.read("/night-reports", reopened));
    expect(list.items).toEqual([{ epoch: 1, night: NIGHT }]);

    const reply = h.read("/night-summary", reopened, { night: NIGHT, epoch: "1" });
    expect(reply.body.epoch).toBe(2);
    expect(dataOf<Report>(reply)).toEqual({ ...before, share_url: null });
  });

  it("끝난 지금 회차도 목록에 넣고 최근 회차를 앞에 둔다", () => {
    const { h, host } = finishedOnce();
    h.write("/demo/reset", host);
    confirmNight(h, host);
    h.step(host, "open");
    expect(h.step(host, "finish").status).toBe(200);
    const list = dataOf<ReportArchive>(h.read("/night-reports", host));
    expect(list.items.map((item) => item.epoch)).toEqual([2, 1]);
  });

  it("끝나지 않은 회차는 목록에 남기지 않고 조회하면 404를 준다", () => {
    const h = new Harness();
    const { host } = h.create();
    h.write("/demo/reset", host);
    expect(dataOf<ReportArchive>(h.read("/night-reports", host)).items).toEqual([]);
    for (const epoch of ["1", "2"]) {
      const reply = h.read("/night-summary", host, { night: NIGHT, epoch });
      expect(reply.status).toBe(404);
      expect(reply.body.code).toBe("NIGHT_NOT_FOUND");
    }
  });

  it("손님과 사장님에게는 지난 보고서를 주지 않는다", () => {
    const { h } = finishedOnce();
    const owner = h.enter("owner", "dev-owner", "H");
    const guest = h.enter("guest", "dev-guest-2");
    expect(h.read("/night-reports", owner).status).toBe(403);
    expect(h.read("/night-reports", guest).status).toBe(403);
    expect(h.read("/night-summary", owner, { night: NIGHT, epoch: "1" }).status).toBe(403);
  });
});
