import type { ReactNode } from "react";
import { clockLabel, josa, kindLabel, SHOP_NAMES } from "@/app/_shared/ui";
import type { Report, Timeline } from "@/app/_shared/api/types";
import { Fold } from "./Fold";
import { shopArrivalRows } from "./metrics";
import styles from "./office.module.css";
import { OpenCountChart } from "./OpenCountChart";
import { openShopCounts } from "./stair";

const REASON_AT_UNMET: Record<string, string> = {
  full: "만석",
  closed: "마감",
  soldout: "재료 소진",
};

const REASON_IN_CHAIN: Record<string, string> = {
  full: "만석이 됐어요",
  closed: "마감했어요",
  soldout: "재료가 떨어졌어요",
};

function Row({
  title,
  note,
  use,
  children,
}: {
  title: string;
  note: string;
  use: string | null;
  children: ReactNode;
}) {
  return (
    <li>
      <div>
        <h3>{title}</h3>
        <p>{note}</p>
      </div>
      <div>{children}</div>
      <div className={styles.use}>{use ? <p>{use}</p> : null}</div>
    </li>
  );
}

function shopName(report: Report, shopId: string): string {
  return (
    report.confirmed_shops.find((shop) => shop.id === shopId)?.name ??
    SHOP_NAMES[shopId]?.name ??
    "가게"
  );
}

function kindsOf(report: Report): string[] {
  const kinds = new Set<string>();
  for (const shop of report.confirmed_shops) {
    const kind = SHOP_NAMES[shop.id]?.kind;
    if (kind) kinds.add(kind);
  }
  for (const kind of Object.keys(report.unmet)) kinds.add(kind);
  return [...kinds];
}

function reasonsOf(timeline: Timeline | null, kind: string): string[] {
  if (!timeline) return [];
  const reasons = timeline.events
    .filter((event) => event.type === "unmet" && SHOP_NAMES[event.shop_id]?.kind === kind)
    .map((event) => (event.reason ? REASON_AT_UNMET[event.reason] : undefined))
    .filter((reason): reason is string => reason !== undefined);
  return [...new Set(reasons)];
}

function UnmetRow({ report }: { report: Report }) {
  const kinds = kindsOf(report);
  const missed = kinds.filter((kind) => (report.unmet[kind] ?? 0) > 0);
  const found = kinds.filter((kind) => !missed.includes(kind)).map(kindLabel);
  return (
    <Row
      title="무엇을 찾다 못 찾았나요"
      note="네모 하나가 손님 한 팀이에요"
      use="어떤 가게를 더 모을지 정할 때 봐요."
    >
      {missed.length > 0 ? (
        <table className={styles.tbl} aria-label="찾다 못 찾은 음식">
          <thead>
            <tr>
              <th>음식</th>
              <th>못 찾은 까닭</th>
              <th className={styles.r}>모두</th>
            </tr>
          </thead>
          <tbody>
            {missed.map((kind) => {
              const count = report.unmet[kind] ?? 0;
              return (
                <tr key={kind}>
                  <th scope="row">{kindLabel(kind)}</th>
                  <td>
                    <span className={styles.cause}>
                      <span className={`${styles.bl} ${styles.missBlocks}`} aria-hidden="true">
                        {Array.from({ length: count }, (_, index) => (
                          <i key={index} />
                        ))}
                      </span>
                      {reasonsOf(report.timeline, kind).join(", ")}
                    </span>
                  </td>
                  <td className={styles.r}>{count}건</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : null}
      {found.length > 0 ? (
        <p className={styles.noneMissed}>
          {missed.length > 0 ? `${josa(found.join(", "), "은", "는")} 0건이에요` : "못 찾은 음식이 없었어요"}
        </p>
      ) : null}
    </Row>
  );
}

function ChainRow({ report }: { report: Report }) {
  const timeline = report.timeline;
  if (!timeline) return null;
  const lost = timeline.events.find((event) => event.type === "unmet");
  if (!lost) return null;
  const after = (type: string) =>
    timeline.events.find(
      (event) => event.type === type && Date.parse(event.at) >= Date.parse(lost.at),
    );
  const route = after("route");
  const arrival = after("alternative_arrive");
  const steps = [
    {
      key: "miss",
      title: lost.reason ? (REASON_IN_CHAIN[lost.reason] ?? "놓쳤어요") : "놓쳤어요",
      detail: `${shopName(report, lost.shop_id)}, ${clockLabel(lost.at)}`,
    },
    route && {
      key: "route",
      title: `${shopName(report, route.shop_id)} 길 찾기`,
      detail: clockLabel(route.at),
    },
    arrival && {
      key: "arrive",
      title: "도착했어요",
      detail: `${clockLabel(arrival.at)}. 결제는 몰라요`,
    },
  ].filter((step): step is { key: string; title: string; detail: string } => Boolean(step));
  return (
    <Row
      title="놓친 손님은 어디로 갔나요"
      note={`가려던 가게가 더 못 받게 된 ${report.lost_sessions}팀 중 ${report.alternative_arrivals}팀이 다른 가게에 도착했어요`}
      use="어느 안내판에서 손님이 이어지는지 볼 때 써요."
    >
      <ol className={styles.chain}>
        {steps.map((step) => (
          <li key={step.key}>
            <b>{step.title}</b>
            {step.detail}
          </li>
        ))}
      </ol>
    </Row>
  );
}

function OpenCountRow({ report, now }: { report: Report; now: string }) {
  const title = "몇 시까지 먹을 수 있었나요";
  const use = "더 늦게까지 받을 가게가 필요한지 볼 때 써요.";
  const timeline = report.timeline;
  if (!timeline)
    return (
      <Row title={title} note="주문할 수 있던 가게 수" use={use}>
        <p className={styles.na}>자료 없음</p>
        <p>시간대별 기록이 아직 오지 않았어요.</p>
      </Row>
    );
  const until = report.phase === "operating" ? now : undefined;
  const points = openShopCounts(timeline, until);
  return (
    <Row title={title} note="10분마다 주문할 수 있던 가게 수예요" use={use}>
      <OpenCountChart timeline={timeline} points={points} />
      <Fold summary="주문할 수 있던 가게 수를 표로 보기">
        <table className={styles.tbl} aria-label="시간대별 주문할 수 있던 가게 수">
          <thead>
            <tr>
              <th>시각</th>
              <th>가게 수</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.at}>
                <th scope="row">{point.label}</th>
                <td>{point.count === null ? "아직이에요" : `${point.count}곳`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
    </Row>
  );
}

function ArrivalRow({ report }: { report: Report }) {
  const rows = shopArrivalRows(report);
  return (
    <Row
      title="가게별 도착"
      note="속이 찬 네모 하나가 도착한 손님 한 팀이에요"
      use="가게 QR이 눈에 띄는지 볼 때 써요."
    >
      {report.by_shop === null ? (
        <p>
          <b>숨김</b> {rows[0]?.reason ?? "가게별 도착은 숨겨요"}
        </p>
      ) : (
        <table className={styles.tbl} aria-label="가게별 도착">
          <thead>
            <tr>
              <th>가게</th>
              <th>도착</th>
              <th className={styles.r}>도착 확인</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.name}</th>
                <td>
                  <span className={styles.bl} aria-hidden="true">
                    {Array.from({ length: row.count ?? 0 }, (_, index) => (
                      <i key={index} />
                    ))}
                  </span>
                </td>
                <td className={styles.r}>{row.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Row>
  );
}

export function ReadingSection({ report, now }: { report: Report; now: string }) {
  const operating = report.phase === "operating";
  const started = operating || report.phase === "finished";
  return (
    <section className={styles.sec} aria-labelledby="reading-title">
      <h2 id="reading-title">
        {operating ? "지금까지 기록에서 읽을 것" : "어젯밤 기록에서 읽을 것"}
      </h2>
      <p>하룻밤 기록이라 숫자가 작아요. 정하는 일은 여러 밤을 모아 본 뒤에 하세요.</p>
      <ul className={styles.rows}>
        {started ? <UnmetRow report={report} /> : null}
        {started ? <ChainRow report={report} /> : null}
        <OpenCountRow report={report} now={now} />
        <ArrivalRow report={report} />
      </ul>
    </section>
  );
}
