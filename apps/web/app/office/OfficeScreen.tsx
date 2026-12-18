"use client";

import Link from "next/link";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useNightSummary } from "@/app/_shared/api/queries";
import type { Envelope, Report } from "@/app/_shared/api/types";
import { ContentSwap, LoadingScreen, RetryNotice, StaleNotice } from "@/app/_shared/ui";
import { ArrivalSection } from "./ArrivalSection";
import { ConfirmedList } from "./ConfirmedList";
import { alleySays, defaultTab, OFFICE_TABS, type OfficeTab } from "./headline";
import { AlleyHeadline } from "./AlleyHeadline";
import { HowCounted } from "./HowCounted";
import { MetricsTable } from "./MetricsTable";
import { NIGHT } from "./night";
import { NightSchedule } from "./NightSchedule";
import styles from "./office.module.css";
import { OpenCountSection } from "./OpenCountSection";
import { ShareBlock } from "./ShareBlock";
import { Tabs } from "./Tabs";

const tabParser = parseAsStringLiteral(OFFICE_TABS);

function NightBody({
  report,
  now,
  withShare,
  withRoster,
}: {
  report: Report;
  now: string;
  withShare: boolean;
  withRoster: boolean;
}) {
  return (
    <>
      {withShare ? <ShareBlock shareUrl={report.share_url} /> : null}
      {withRoster ? <ConfirmedList report={report} /> : null}
      {report.timeline ? <NightSchedule report={report} timeline={report.timeline} /> : null}
      <MetricsTable report={report} />
      <OpenCountSection report={report} now={now} />
      <ArrivalSection report={report} />
      <HowCounted />
    </>
  );
}

function PlanBody({ report }: { report: Report }) {
  return (
    <>
      <ConfirmedList report={report} />
      <ShareBlock shareUrl={report.share_url} />
      <HowCounted />
    </>
  );
}

function ReportBody({
  envelope,
  tab,
  onSelect,
}: {
  envelope: Envelope<Report>;
  tab: OfficeTab;
  onSelect: (tab: OfficeTab) => void;
}) {
  const report = envelope.data;
  const says = alleySays(report);
  return (
    <>
      <Tabs current={tab} onSelect={onSelect} />
      <AlleyHeadline title={says.title} sub={says.sub} />
      <ContentSwap contentKey={tab}>
        {tab === "plan" ? <PlanBody report={report} /> : null}
        {tab === "live" ? (
          <NightBody report={report} now={envelope.now} withShare withRoster={false} />
        ) : null}
        {tab === "morning" ? (
          <NightBody report={report} now={envelope.now} withShare={false} withRoster />
        ) : null}
      </ContentSwap>
    </>
  );
}

export default function OfficeScreen() {
  const summary = useNightSummary<Report>("office", NIGHT);
  const [chosen, setChosen] = useQueryState("tab", tabParser);

  let body;
  if (summary.data) {
    const tab = chosen ?? defaultTab(summary.data.data.phase);
    body = (
      <ReportBody envelope={summary.data} tab={tab} onSelect={(next) => void setChosen(next)} />
    );
  } else if (summary.isError) {
    body = (
      <RetryNotice
        message="보고서를 불러오지 못했어요"
        pending={summary.isFetching}
        onRetry={() => void summary.refetch()}
      />
    );
  } else {
    return <LoadingScreen label="상인회 보고서를 불러오고 있어요" />;
  }

  return (
    <div className={styles.root}>
      <div className={styles.page}>
        <header className={styles.top}>
          <div>
            <b>화양사거리 상인회</b>
            <small>말하는 밤골목, 함께 연 밤의 기록</small>
          </div>
          <Link className={styles.noprint} href="/">
            사장님과 손님 화면
          </Link>
        </header>
        <main>
          {summary.data ? <StaleNotice failing={summary.isError} at={summary.data.now} /> : null}
          {body}
        </main>
      </div>
    </div>
  );
}
