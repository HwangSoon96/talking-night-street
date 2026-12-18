"use client";

import Link from "next/link";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { useNightSummary } from "@/app/_shared/api/queries";
import type { Envelope, FinishedNight, Report } from "@/app/_shared/api/types";
import { LoadingScreen, RetryNotice, StaleNotice } from "@/app/_shared/ui";
import { LiveNumbers } from "./LiveNumbers";
import { ConfirmedList } from "./ConfirmedList";
import { alleySays, defaultTab, isNotTogether, OFFICE_TABS, type OfficeTab } from "./headline";
import { AlleyHeadline } from "./AlleyHeadline";
import { HowCounted } from "./HowCounted";
import { MetricsTable } from "./MetricsTable";
import { NIGHT, pastReportParser, reportLabel } from "./night";
import { NightSchedule, type ScheduleMode } from "./NightSchedule";
import styles from "./office.module.css";
import { ReadingSection } from "./ReadingSection";
import { ReportToolbar } from "./ReportToolbar";
import { ShareBlock } from "./ShareBlock";
import { TabFade } from "./TabFade";
import { Tabs } from "./Tabs";

const tabParser = parseAsStringLiteral(OFFICE_TABS);

function NightBody({
  night,
  report,
  now,
  mode,
}: {
  night: string;
  report: Report;
  now: string;
  mode: Exclude<ScheduleMode, "plan">;
}) {
  const live = mode === "live";
  return (
    <>
      {report.timeline ? (
        <NightSchedule
          night={night}
          report={report}
          timeline={report.timeline}
          now={now}
          mode={mode}
        />
      ) : null}
      {live ? <LiveNumbers report={report} now={now} /> : null}
      {live && !isNotTogether(report) ? (
        <ShareBlock shareUrl={report.share_url} />
      ) : (
        <ConfirmedList report={report} />
      )}
      <MetricsTable report={report} />
      <ReadingSection report={report} now={now} />
      <HowCounted />
    </>
  );
}

function PlanBody({ report, now, night }: { report: Report; now: string; night: string }) {
  return (
    <>
      {report.timeline ? (
        <NightSchedule
          night={night}
          report={report}
          timeline={report.timeline}
          now={now}
          mode="plan"
        />
      ) : null}
      <ConfirmedList report={report} />
      {isNotTogether(report) ? null : <ShareBlock shareUrl={report.share_url} />}
      <HowCounted />
    </>
  );
}

function Headline({ report }: { report: Report }) {
  const says = alleySays(report);
  return <AlleyHeadline title={says.title} sub={says.sub} />;
}

function CurrentBody({ envelope, tab }: { envelope: Envelope<Report>; tab: OfficeTab }) {
  const report = envelope.data;
  return (
    <>
      <Headline report={report} />
      <TabFade tabKey={tab}>
        {tab === "plan" ? <PlanBody report={report} now={envelope.now} night={NIGHT} /> : null}
        {tab === "live" ? (
          <NightBody night={NIGHT} report={report} now={envelope.now} mode="live" />
        ) : null}
        {tab === "morning" ? (
          <NightBody night={NIGHT} report={report} now={envelope.now} mode="morning" />
        ) : null}
      </TabFade>
    </>
  );
}

function PastBody({ past, envelope }: { past: FinishedNight; envelope: Envelope<Report> }) {
  return (
    <>
      <Headline report={envelope.data} />
      <NightBody night={past.night} report={envelope.data} now={envelope.now} mode="morning" />
    </>
  );
}

export default function OfficeScreen() {
  const [past, setPast] = useQueryState("past", pastReportParser);
  const [chosen, setChosen] = useQueryState("tab", tabParser);
  const summary = useNightSummary<Report>("office", past?.night ?? NIGHT, past?.epoch);
  const [pickedHere, setPickedHere] = useState(false);

  const tab = summary.data && !past ? (chosen ?? defaultTab(summary.data.data.phase)) : null;

  let body;
  if (summary.data) {
    const shown = past ?? { night: NIGHT, epoch: summary.data.epoch };
    body = (
      <>
        <StaleNotice failing={summary.isError} at={summary.data.now} />
        <p className={styles.period} data-testid="report-period">
          {reportLabel(shown)}
        </p>
        {past ? (
          <PastBody past={past} envelope={summary.data} />
        ) : (
          <CurrentBody envelope={summary.data} tab={tab ?? "morning"} />
        )}
      </>
    );
  } else if (summary.isError) {
    body = (
      <RetryNotice
        message={past ? "지난 보고서를 불러오지 못했어요" : "보고서를 불러오지 못했어요"}
        pending={summary.isFetching}
        onRetry={() => void summary.refetch()}
      />
    );
  } else if (pickedHere) {
    body = <p role="status">보고서를 불러오고 있어요</p>;
  } else {
    return <LoadingScreen label="상인회 보고서를 불러오고 있어요" />;
  }

  return (
    <div className={styles.root} data-when={tab ?? "morning"}>
      <div className={styles.page}>
        <header className={styles.bar}>
          <p className={styles.org}>
            화양사거리 상인회<span>말하는 밤골목, 함께 연 밤의 기록</span>
          </p>
          <Link className={`${styles.home} ${styles.noprint}`} href="/" target="_top">
            사장님과 손님 화면
          </Link>
          {tab ? <Tabs current={tab} onSelect={(next) => void setChosen(next)} /> : null}
        </header>
        <main>
          <ReportToolbar
            selected={past}
            onSelect={(next) => {
              setPickedHere(true);
              void setPast(next);
            }}
            printable={summary.data !== undefined}
          />
          {body}
        </main>
      </div>
    </div>
  );
}
