"use client";

import { Check, CircleHelp, Printer, X } from "lucide-react";
import { ServiceHeader } from "@/components/ServiceShell";
import { FROM_KEYS, FROM_LABEL, type AlleyData, type PilotNight, type PilotVisitRow } from "@/data/hwayang";
import { useDemo } from "@/lib/demo-store";
import { countsAsGuidedArrival, judgePilot, judgeVisitors, VISITOR_PASS_AT, VISITOR_SEEN_MIN, VISITOR_STOP_BELOW, type VisitorVerdict } from "@/lib/engine";

const DAY = { sun: "일", mon: "월", tue: "화", wed: "수", thu: "목", fri: "금", sat: "토" };

const VERDICT = {
  expand: "다른 골목으로 넓혀도 좋아요",
  hold: "아직 다른 골목으로 넓히기는 일러요",
  stop: "이 방식은 멈추는 게 좋아요",
};

const STATE = {
  pass: { text: "넘김", icon: Check, color: "text-night" },
  miss: { text: "못 넘김", icon: X, color: "text-crowd" },
  unknown: { text: "확인 전", icon: CircleHelp, color: "text-sub" },
};

/** 상권 사업을 맡긴 곳(재단, 구청, 행사 운영사)에 내는 결과 보고서 */
export default function ReportScreen({ alley, pilot }: { alley: AlleyData; pilot: { planned: number; nights: PilotNight[]; visits: PilotVisitRow[]; visitsNights: number } }) {
  const { verdict, checks } = judgePilot(pilot.nights, pilot.visits);
  const reported = pilot.nights.reduce((total, n) => total + n.reported, 0);
  const covered = pilot.nights.reduce((total, n) => total + n.covered, 0);
  const missed = checks.filter((c) => c.state === "miss").length;
  const unknown = checks.filter((c) => c.state === "unknown").length;
  const made = pilot.nights.filter((n) => n.confirmed > 0).length;

  return (
    <>
      <ServiceHeader alley={alley} current="report" />
      <main className="mx-auto max-w-3xl px-5 pb-16 pt-8 print:p-0">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
          <div>
            <h1 className="text-2xl font-extrabold leading-snug sm:text-3xl">화양사거리 시범, {VERDICT[verdict]}</h1>
            <p className="mt-3 text-[17px] leading-relaxed">
              {pilot.nights.length}번 약속해 <strong>{made}번 함께 열었고</strong>, 가게가 더 연 {reported}번 중{" "}
              <strong>{covered}번은 인건비를 넘겼어요</strong>.
            </p>
            <p className="mt-2 text-sm font-semibold text-crowd">화면을 보여 드리기 위한 예시예요. 실제로 운영한 결과가 아니에요.</p>
          </div>
          <button type="button" onClick={() => window.print()} className="btn-secondary !w-auto shrink-0 print:hidden">
            <Printer size={18} aria-hidden="true" />
            보고서 인쇄
          </button>
        </div>

        <section aria-labelledby="verdict" className="mt-10">
          <h2 id="verdict" className="text-xl font-extrabold">넓혀도 될지 보는 기준 {checks.length}가지</h2>
          <p className="mt-1 leading-relaxed text-sub">
            {missed}가지는 못 넘겼고 {unknown}가지는 아직 확인하지 못했어요. 모두 넘겨야 넓혀요.
          </p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {checks.map(({ label, now, goal, state }) => {
              const { text, icon: Icon, color } = STATE[state];
              return (
                <li key={label} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="font-semibold">{label}</p>
                    <p className="text-sm text-sub">{state === "unknown" ? now : `지금 ${now}, 기준 ${goal}`}</p>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1.5 text-[15px] font-bold ${color}`}>
                    <Icon size={18} aria-hidden="true" />
                    {text}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <ThisWeek alley={alley} round={pilot.nights.length + 1} />

        <ArrivalSection alley={alley} example={pilot.visits} nights={pilot.visitsNights} />

        <section aria-labelledby="nights" className="mt-10 break-inside-avoid">
          <h2 id="nights" className="text-xl font-extrabold">밤마다의 기록 (예시)</h2>
          <table className="mt-3 w-full text-[15px]">
            <thead className="border-b-2 border-ink text-sm text-sub">
              <tr>
                {["회차", "조건을 건 가게", "함께 열기로", "실제로 연", "인건비 넘긴"].map((head, i) => (
                  <th key={head} scope="col" className={`py-2 align-bottom font-semibold ${i ? "pl-2 text-right" : "text-left"}`}>{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pilot.nights.map((n) => (
                <tr key={n.round}>
                  <th scope="row" className="whitespace-nowrap py-3 text-left font-semibold">{n.round}회 ({DAY[n.night]})</th>
                  <td className="pl-2 text-right">{n.pledged}곳</td>
                  {n.confirmed ? (
                    <>
                      <td className="pl-2 text-right">{n.confirmed}곳</td>
                      <td className="pl-2 text-right">{n.opened}곳</td>
                      <td className="pl-2 text-right">{n.covered}곳</td>
                    </>
                  ) : (
                    <td colSpan={3} className="pl-2 text-right text-sub">조건이 맞지 않아 열지 않음</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-sm leading-relaxed text-sub">
            가게별 매출과 각자 건 조건은 이 보고서에 나오지 않아요. 인건비를 넘겼는지는 사장님이 다음 날 적은 결제 건수에 업종별 평균 금액을 곱해 어림한 값이에요.
          </p>
        </section>
      </main>
    </>
  );
}

/** 사장님 화면과 이어지는 이번 약속의 진행 상황 */
function ThisWeek({ alley, round }: { alley: AlleyData; round: number }) {
  const { demo, night, neighbors, confirmed, myStore } = useDemo(alley);
  const pledged = neighbors.length + (demo.phase === "plan" ? 0 : 1);
  // 다른 가게의 영업 알림은 아직 연결된 자료가 없어 확인 전으로 둡니다.
  const settled = demo.lateTickets !== null;
  const isOpen = (id: string) => id === myStore.id && demo.opened;
  const waiting = confirmed.filter((s) => !isOpen(s.id)).length;

  return (
    <section aria-labelledby="this-week" className="mt-10 break-inside-avoid rounded-2xl bg-mist p-5">
      <h2 id="this-week" className="text-lg font-extrabold">이번 약속: {round}회 {night.label}</h2>
      {demo.phase !== "decided" ? (
        <p className="mt-1 leading-relaxed">가게 {pledged}곳이 조건을 걸었어요. 수요일 밤 9시에 함께 열지 정해져요.</p>
      ) : confirmed.length === 0 ? (
        <p className="mt-1 leading-relaxed">조건이 맞지 않아 이번에는 열지 않아요. 가게에 따로 연락할 일은 없어요.</p>
      ) : (
        <>
          <p className="mt-1 leading-relaxed">
            {confirmed.length}곳이 함께 열기로 했어요.{" "}
            {settled ? "다음 날 결과를 모으고 있어요." : waiting > 0 ? `${waiting}곳은 아직 영업 알림이 없으니 ${night.label} 밤에 확인해 주세요.` : "모두 영업을 알렸어요."}
          </p>
          <ul className="mt-3 divide-y divide-line">
            {confirmed.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-2.5">
                <span className="font-semibold">{s.name}</span>
                <span className={`text-[15px] ${isOpen(s.id) ? "font-bold text-night" : "text-sub"}`}>{isOpen(s.id) ? settled ? "영업함" : "영업 중" : "알림 전"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[15px]">다음 날 결과를 적은 가게 <strong>{settled ? 1 : 0}곳</strong></p>
        </>
      )}
      <p className="mt-2 text-sm text-sub">시연에서는 이번 약속을 예시 기록에 더하지 않아요.</p>
    </section>
  );
}

function VisitTable({ rows, label }: { rows: PilotVisitRow[]; label: string }) {
  return (
    <table className="mt-3 w-full text-[15px]">
      <caption className="sr-only">{label}</caption>
      <thead className="border-b-2 border-ink text-sm text-sub">
        <tr>
          {["출발지", "안내를 봄", "길 찾기", "직원 확인 도착", "안내가 없었으면 안 왔다고 답함"].map((head, i) => (
            <th key={head} scope="col" className={`py-2 align-bottom font-semibold ${i ? "pl-2 text-right" : "text-left"}`}>{head}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((r) => (
          <tr key={r.from}>
            <th scope="row" className="py-3 text-left font-semibold">{FROM_LABEL[r.from]}</th>
            <td className="pl-2 text-right">{r.seen}명</td>
            <td className="pl-2 text-right">{r.directions}명</td>
            <td className="pl-2 text-right">{r.arrived}명</td>
            <td className="pl-2 text-right">{r.answered}명 중 {r.wouldNot}명</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 안내를 본 손님이 실제로 왔는지. 예시 기록과 이번 시연의 기록을 섞지 않습니다. */
const NEXT: Record<VisitorVerdict, string> = {
  wait: "함께 연 4밤이 지난 뒤에 판단해요.",
  "fix-exposure": `안내를 본 사람이 하룻밤 평균 ${VISITOR_SEEN_MIN}팀에 못 미쳐, 걸을 마음은 아직 판단할 수 없어요. 안내 QR의 위치와 노출부터 고쳐요.`,
  stop: `안내는 충분히 봤는데 도착이 하룻밤 평균 ${VISITOR_STOP_BELOW}팀에 못 미쳐요. 손님을 보내는 부분은 멈춰요.`,
  adjust: `도착이 하룻밤 평균 ${VISITOR_STOP_BELOW}팀 이상 ${VISITOR_PASS_AT}팀 미만이에요. 혜택이나 안내를 한 번만 바꿔 4밤 더 봐요.`,
  pass: `도착이 하룻밤 평균 ${VISITOR_PASS_AT}팀 이상이라 넓힐 기준을 넘겼어요.`,
};

function ArrivalSection({ alley, example, nights }: { alley: AlleyData; example: PilotVisitRow[]; nights: number }) {
  const { demo } = useDemo(alley);
  const demoRows: PilotVisitRow[] = FROM_KEYS.map((from) => {
    const v = demo.visits[from];
    const n = (ok?: boolean) => (ok ? 1 : 0);
    return {
      from,
      seen: n(v?.viewed),
      directions: n(v?.directions),
      // 안내를 보고(열람) 온 사람의 도착만 이동 성과로 셉니다.
      arrived: n(countsAsGuidedArrival(v)),
      answered: n(!!v?.answer),
      wouldNot: n(v?.answer === "no"),
      wouldYes: n(v?.answer === "yes"),
      unsure: n(v?.answer === "unsure"),
    };
  });
  // 판정은 야장에서 온 손님만으로 합니다.
  const yajang = example.find((r) => r.from === "yajang");
  const seen = judgeVisitors({ nights, seen: yajang?.seen ?? 0, arrived: yajang?.arrived ?? 0 });
  const round = (value: number) => Math.round(value * 10) / 10;
  const demoTotal = demoRows.reduce((total, r) => total + r.seen, 0);

  return (
    <section aria-labelledby="arrival" className="mt-10 break-inside-avoid">
      <h2 id="arrival" className="text-xl font-extrabold">안내를 본 손님이 실제로 왔나</h2>
      <p className="mt-1 leading-relaxed text-sub">
        손님 한 명을 이름이나 연락처 없이 임의 번호로만 셉니다. 한 사람이 여러 번 눌러도 한 번으로 세요.
      </p>
      <p className="mt-2 font-semibold leading-relaxed">
        도착 수는 안내를 본 뒤 3시간 안에 와서 직원이 확인한 손님이에요.
      </p>

      <h3 className="mt-5 font-bold">예시 기록, 함께 연 {nights}밤 합계 (안내는 함께 연 밤에만 나가요)</h3>
      <p className="text-sm font-semibold text-crowd">화면을 보여 드리기 위한 예시예요. 실제로 운영한 결과가 아니에요.</p>
      <VisitTable rows={example} label="예시 기록, 함께 연 밤 합계, 출발지별 이동" />
      <p className="mt-3 text-[15px] leading-relaxed">
        <strong>야장에서 하룻밤 평균 {round(seen.seenAvg)}팀이 안내를 보고 {round(seen.arrivedAvg)}팀이 도착했어요.</strong> {NEXT[seen.verdict]}
      </p>
      <p className="mt-1 text-sm text-sub">
        공유 링크와 직접 들어온 손님은 야장에서 왔는지 알 수 없어 판정에 넣지 않고 참고로만 보여 드려요.
      </p>
      {yajang && (
        <p className="mt-2 text-[15px] leading-relaxed">
          야장에서 온 {yajang.arrived}명 중 {yajang.answered}명이 답했고, {yajang.wouldNot}명이 안내가 없었으면 안 왔다고 했어요. 하룻밤으로 나누면 {round(yajang.wouldNot / nights)}팀이에요. 나머지는 안내가 없어도 왔거나 모른다고 했으니, 도착 수를 그대로 서비스의 효과로 보면 안 돼요.
        </p>
      )}
      <p className="mt-1 text-sm text-sub">
        휴대폰 한 대를 한 팀으로 어림해요. {VISITOR_STOP_BELOW}팀과 {VISITOR_PASS_AT}팀은 자료에서 나온 값이 아니라 시범 전에 우리가 정한 값이에요. {VISITOR_SEEN_MIN}팀은 {VISITOR_PASS_AT}팀을 전환율 20%로 나눈 값이에요.
      </p>

      <h3 className="mt-6 font-bold">이번 시연에서 생긴 기록</h3>
      <p className="text-sm text-sub">
        {demoTotal === 0 ? "아직 없어요. 손님 화면에서 가게 목록을 열면 쌓여요. 이 브라우저에만 있고 예시와 더하지 않아요." : "이 브라우저에서 만든 기록이에요. 예시와 더하지 않아요."}
      </p>
      <VisitTable rows={demoRows} label="이번 시연의 기록, 출발지별 이동" />

      <div className="mt-5 grid gap-4 text-[15px] leading-relaxed sm:grid-cols-2">
        <div>
          <h3 className="font-bold">이 숫자로 말할 수 있는 것</h3>
          <p className="mt-1">안내를 보고 길을 찾고 가게에 도착한 사람이 몇 명인지, 어느 출발지에서 많은지요.</p>
        </div>
        <div>
          <h3 className="font-bold">말할 수 없는 것</h3>
          <p className="mt-1">서비스가 이동을 늘렸다는 것이에요. 안내가 없어도 왔을 사람이 섞여 있고, 늘었는지는 약속 없는 주와 비교해야 알 수 있어요.</p>
          <p className="mt-2">남은 구멍도 있어요. 직원이 숫자를 손님에게 알려 줄 수 있고, QR을 찍지 않은 손님은 빠져요. 시범에서는 가게별로 결제 건수보다 확인 수가 많은 밤을 빼고 다시 볼 거예요.</p>
        </div>
      </div>
    </section>
  );
}
