"use client";

import Link from "next/link";
import { ArrowLeft, Check, MessageCircle, Minus, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import AlleyMap, { MapInfo, MapSpike } from "@/components/AlleyMap";
import ServiceShell, { MapGuide, MapView, showFromTop } from "@/components/ServiceShell";
import { AlleyData, BENEFITS, CITY_CORE, BenefitKey, NightKey } from "@/data/hwayang";
import { updateDemo, useDemo } from "@/lib/demo-store";
import { breakEven, formatEok as eok, formatMan, formatWon, lateProfit, maxPassingCondition, staffCode, walkMinutes } from "@/lib/engine";

const STEPS = ["우리 골목", "손익", "조건", "결과"];

export default function OwnerScreen({ alley }: { alley: AlleyData }) {
  const { demo, joinable, myStore, night, neighbors, confirmed } = useDemo(alley);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [mapView, setMapView] = useState<MapView>("alley");
  const [settling, setSettling] = useState(false);
  const [tickets, setTickets] = useState(0);
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevView = useRef<string | null>(null);

  const ticketKrw = alley.tickets[myStore.industry];
  const { needKrw, ticketsNeeded, extendedHours } = breakEven({ ...demo, ticketKrw });
  const success = confirmed.length > 0;
  const view = demo.phase === "plan" ? step === 0 ? `look-${mapView}` : `plan${step}` : success && demo.lateTickets !== null ? "settled" : success && demo.opened && settling ? "settle" : demo.phase;
  const stepNo = demo.phase === "plan" ? step + 1 : 4;

  useEffect(() => {
    if (prevView.current && prevView.current !== view) showFromTop(headingRef.current);
    prevView.current = view;
  }, [view]);

  const litIds = new Set(confirmed.map((s) => s.id));
  const at = ({ lat, lng }: { lat: number; lng: number }) => ({ lat, lng });
  const mine = alley.areas.find((a) => a.kind === "mine")!;
  const yajang = alley.areas.find((a) => a.kind === "yajang")!;
  const dropPercent = Math.round((1 - mine.now / mine.before) * 100);
  const looking = step === 0 && demo.phase === "plan";
  // 다른 가게가 건 조건은 정해지기 전에는 드러내지 않습니다.
  const pinned = success ? confirmed : [myStore];

  const top = Math.max(...alley.areas.map((a) => a.perStore));
  const citySpikes: MapSpike[] = alley.areas.map((a) => ({
    ...at(a),
    id: a.id,
    name: a.name,
    height: a.perStore / top,
    tone: a.kind === "mine" ? "mine" : a.kind === "yajang" ? "hot" : "base",
    label: a.kind === "other" ? undefined : a.kind === "mine" ? "우리 골목" : a.name,
    labelAt: a.kind === "yajang" ? "top" : "bottom",
  }));
  const areaInfo = Object.fromEntries(
    alley.areas.map((a): [string, MapInfo] => {
      const change = Math.round((a.now / a.before - 1) * 100);
      const times = (a.perStore / mine.perStore).toFixed(1);
      return [
        a.id,
        {
          title: a.kind === "mine" ? "화양사거리 우리 골목" : a.name,
          value: `가게당 ${formatMan(a.perStore)}`,
          lines: [
            "2026년 2분기 석 달, 밤 9시~자정 외식 매출",
            `상권 전체는 ${eok(a.now)}, 2022년보다 ${Math.abs(change)}% ${change < 0 ? "줄었어요" : "늘었어요"}.`,
          ],
          meaning:
            a.kind === "mine"
              ? "지도에서 낮은 이 산을 함께 열어 조금씩 올려 보려는 거예요."
              : a.kind === "yajang"
                ? `가게당 우리 골목의 약 ${times}배예요. 걸어서 ${walkMinutes(alley.routeMeters)}분 거리에 손님이 있다는 뜻이에요.`
                : `가게당 우리 골목의 약 ${times}배예요.`,
        },
      ];
    })
  );
  const localTop = Math.max(yajang.perStore, yajang.perStoreBefore);
  const localSpikes: MapSpike[] = [yajang, mine].map((a) => ({
    ...at(a),
    id: a.id,
    name: a.name,
    height: a.perStore / localTop,
    before: a.perStoreBefore / localTop,
    tone: a.kind === "mine" ? "mine" : "hot",
    wide: true,
    labelAt: a.kind === "mine" ? "top" : "bottom",
    label: `${a.kind === "mine" ? "우리 골목" : a.name} 가게당 ${formatMan(a.perStore)}`,
  }));
  const map =
    looking && mapView === "seoul" ? (
      <AlleyMap
        label="서울 상권의 밤 매출 지도"
        spikes={citySpikes}
        info={areaInfo}
        focus={alley.areas.filter((a) => a.kind !== "other").map(at)}
        compactFocus={CITY_CORE}
      />
    ) : looking ? (
      <AlleyMap
        label="화양사거리 골목과 건대입구역의 밤 매출 지도"
        spikes={localSpikes}
        info={areaInfo}
        zones={[{ ...at(mine), radius: 170, tone: "dim" }]}
        dots={alley.stores.map(at)}
        focus={[at(yajang), at(mine), ...neighbors.map(at)]}
      />
    ) : (
      <AlleyMap
        label={success ? "함께 여는 가게 지도" : "우리 가게 지도"}
        zones={[{ ...at(mine), radius: 170, tone: success ? "lamp" : "dim" }]}
        pins={pinned.map((s) => ({
          ...at(s),
          id: s.id,
          name: s.id === myStore.id ? "우리 가게" : s.name,
          mark: "",
          lit: litIds.has(s.id),
          showName: s.id === myStore.id,
        }))}
        info={Object.fromEntries(
          pinned.map((s) => [
            s.id,
            s.id === myStore.id
              ? {
                  title: `우리 가게 (${myStore.name})`,
                  lines: [success ? `${night.label}에 자정까지 열어요.` : `평소 밤 ${demo.closeHour - 12}시에 닫아요.`],
                  meaning: success ? `함께 여는 가게가 ${confirmed.length}곳이에요.` : "혼자 더 열면 인건비를 혼자 떠안아요.",
                }
              : { title: s.name, lines: [`${s.cat}, ${night.label}에 자정까지 함께 열어요.`] },
          ])
        )}
        snug
        focus={[at(myStore), ...neighbors.map(at)]}
      />
    );
  const guide: MapGuide = {
    // 지도 범위는 골목을 살펴보는 첫 단계에서만 바꿉니다.
    range: looking ? { view: mapView, onView: setMapView } : undefined,
    ...(!looking
      ? { legend: [success ? { mark: "dot", color: "#ffb81c", text: "자정까지 함께 여는 가게" } : { mark: "dot", color: "#7b869b", text: "아직 혼자인 우리 가게" }] }
      : mapView === "seoul"
        ? {
            title: "뾰족할수록 가게당 밤 9시~자정 매출이 많은 곳이에요",
            legend: [
              { mark: "spike", color: "#ff6a52", text: "야장이 있는 건대" },
              { mark: "spike", color: "#ffffff", text: "우리 골목" },
              { mark: "spike", color: "#96aae1", text: "다른 상권" },
            ],
          }
        : {
            legend: [
              { mark: "spike", color: "#ffffff", text: "올해 가게당 밤 매출" },
              { mark: "dashed", color: "#ffffff", text: "2022년" },
              { mark: "dot", color: "#93a1c4", text: "음식점" },
            ],
          }),
  };

  const heading = (text: string) => (
    <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold leading-snug outline-none">{text}</h1>
  );

  function editCondition() {
    setStep(2);
    setCopy("idle");
    setSettling(false);
    setTickets(0);
    updateDemo({ phase: "plan", opened: false, goingIds: [], usedIds: [], lateTickets: null });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${location.origin}/?from=link`);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  }

  let body;
  let footer;

  if (view === "look-seoul") {
    body = (
      <>
        {heading("서울의 밤에서 우리 골목은 이만큼 낮아요")}
        <p className="mt-3 leading-relaxed text-sub">
          붉은 곳이 야장이 있는 건대입구역이고, 바로 옆 노란 이름표가 우리 골목이에요. 구마다 밤 매출이 가장 많은 상권을 골라 실제 자료로 비교했어요.
        </p>
        <p className="mt-3 leading-relaxed text-sub">뾰족한 산을 누르면 우리 골목의 몇 배인지 나와요.</p>
      </>
    );
    footer = <button type="button" className="btn-primary" onClick={() => setMapView("alley")}>우리 골목으로 돌아가기</button>;
  } else if (view === "look-alley") {
    body = (
      <>
        {heading(`사장님, 우리 골목의 밤 매출이 4년 사이 ${dropPercent}% 줄었어요`)}
        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-mist p-4">
          <div><dt className="text-sm text-sub">2022년 2분기</dt><dd className="text-xl font-extrabold">{eok(mine.before)}</dd></div>
          <div><dt className="text-sm text-sub">2026년 2분기</dt><dd className="text-xl font-extrabold">{eok(mine.now)}</dd></div>
        </dl>
        <p className="mt-2 text-sm text-sub">외식 업종의 밤 9시~자정 매출 합계예요.</p>
        <p className="mt-4 leading-relaxed">
          걸어서 {walkMinutes(alley.routeMeters)}분 거리에 야장이 있어요. 더 열면 남을지 먼저 계산해 보세요.
        </p>
      </>
    );
    footer = <button type="button" className="btn-primary" onClick={() => setStep(1)}>더 열면 남을까?</button>;
  } else if (view === "plan1") {
    body = (
      <>
        <BackButton onClick={() => setStep(0)}>우리 골목</BackButton>
        {heading(
          demo.staff === 0
            ? `직원을 더 안 쓰면 추가 인건비 없이 ${extendedHours}시간 더 열 수 있어요`
            : `${night.label}에 ${extendedHours}시간 더 열려면 결제 ${ticketsNeeded}건이 필요해요`
        )}
        <p className="mt-2 leading-relaxed text-sub">
          {demo.staff === 0
            ? "임대료와 공과금, 사장님의 시간은 넣지 않은 계산이에요."
            : `${formatWon(needKrw)}어치를 팔아야 재료비를 빼고도 직원 ${demo.staff}명의 인건비가 나와요. 1건은 약 ${formatWon(ticketKrw)}으로 봤어요.`}
        </p>
        <label htmlFor="my-store" className="mb-2 mt-5 block font-bold">우리 가게</label>
        <select
          id="my-store"
          className="min-h-[48px] w-full rounded-lg border border-[#aeb7c7] bg-white px-3 text-base"
          value={myStore.id}
          onChange={(e) => updateDemo({ myStoreId: e.target.value })}
        >
          {joinable.map((s) => (
            <option key={s.id} value={s.id}>{s.name} ({s.cat})</option>
          ))}
        </select>
        <p className="mt-1.5 text-sm text-sub">골목 중심에서 200m 안의 영업 중인 음식점 {alley.stores.length}곳 중에서 골라요. (예시 데이터)</p>
        <Field label="더 열 요일">
          <div className="grid grid-cols-2 gap-2">
            {alley.nights.map(({ key, label }) => (
              <button key={key} type="button" className="choice" aria-pressed={night.key === key} onClick={() => updateDemo({ night: key })}>
                {label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="평소 닫는 시각">
          <div className="grid grid-cols-3 gap-2">
            {[21, 22, 23].map((hour) => (
              <button key={hour} type="button" className="choice" aria-pressed={demo.closeHour === hour} onClick={() => updateDemo({ closeHour: hour })}>
                밤 {hour - 12}시
              </button>
            ))}
          </div>
        </Field>
        <Field label="더 남아 일할 직원">
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((count) => (
              <button key={count} type="button" className="choice" aria-pressed={demo.staff === count} onClick={() => updateDemo({ staff: count })}>
                {count === 0 ? "없음" : `${count}명`}
              </button>
            ))}
          </div>
        </Field>
        <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px]">
          <input type="checkbox" className="h-5 w-5 accent-night" checked={demo.is5Plus} onChange={(e) => updateDemo({ is5Plus: e.target.checked })} />
          직원이 5명 이상인 가게예요 (야간수당 포함)
        </label>
      </>
    );
    footer = (
      <>
        <button type="button" className="btn-primary" onClick={() => setStep(2)}>혼자는 부담돼요, 함께 열기</button>
      </>
    );
  } else if (view === "plan2") {
    body = (
      <>
        <BackButton onClick={() => setStep(1)}>손익</BackButton>
        {heading(`${demo.minN}곳이 함께 열면 저도 열게요`)}
        <p className="mt-2 leading-relaxed text-sub">몇 곳이면 안심하고 여실 수 있나요? 이만큼 안 모이면 약속은 없던 일이 돼요.</p>
        <ul aria-hidden="true" className="mt-5 flex flex-wrap gap-2 text-[13px] font-bold">
          {Array.from({ length: demo.minN }, (_, i) => (
            <li key={i} className={`rounded-full px-3 py-1.5 ${i ? "bg-lamp" : "bg-night text-white"}`}>{i ? "옆 가게" : "우리 가게"}</li>
          ))}
        </ul>
        <Counter value={demo.minN} unit="곳" suffix=" 이상" min={2} max={8} onChange={(minN) => updateDemo({ minN })} />
        <fieldset className="mt-6">
          <legend className="mb-1 font-bold">그날 손님에게 줄 혜택</legend>
          {(Object.keys(BENEFITS) as BenefitKey[]).map((key) => (
            <label key={key} className="flex min-h-[48px] cursor-pointer items-center gap-3 border-b border-line text-[15px]">
              <input type="radio" name="benefit" className="h-5 w-5 accent-night" checked={demo.benefit === key} onChange={() => updateDemo({ benefit: key })} />
              {BENEFITS[key] || "혜택 없이 열기"}
            </label>
          ))}
        </fieldset>
      </>
    );
    footer = (
      <button type="button" className="btn-primary" onClick={() => updateDemo({ phase: "pledged" })}>
        이 조건으로 약속하기
      </button>
    );
  } else if (view === "pledged") {
    body = (
      <>
        {heading(`${demo.minN}곳이 모이면 ${night.label}에 자정까지 열어요`)}
        <p className="mt-2 leading-relaxed text-sub">
          약속을 받았어요. 다른 가게의 조건까지 모아 수요일 밤 9시에 알려 드릴게요.
        </p>
        <button type="button" className="btn-secondary mt-6" onClick={editCondition}>조건 바꾸기</button>
      </>
    );
    footer = (
      <>
        <p className="text-center text-sm text-sub">시연에서는 기다리지 않고 볼 수 있어요.</p>
        <button type="button" className="btn-primary" onClick={() => { setMapView("alley"); updateDemo({ phase: "decided" }); }}>수요일 밤 9시 결과 보기</button>
      </>
    );
  } else if (view === "settle") {
    body = (
      <>
        <BackButton onClick={() => setSettling(false)}>함께 여는 가게</BackButton>
        {heading("어젯밤 결제는 몇 건이었나요?")}
        <p className="mt-2 leading-relaxed text-sub">
          평소 닫는 밤 {demo.closeHour - 12}시부터 자정까지 받은 결제만 적어 주세요. 결제 건수는 운영사에 보내지 않아요.
        </p>
        <Counter value={tickets} unit="건" min={0} max={30} onChange={setTickets} />
      </>
    );
    footer = <button type="button" className="btn-primary" onClick={() => updateDemo({ lateTickets: tickets })}>남았는지 보기</button>;
  } else if (view === "settled") {
    const count = demo.lateTickets ?? 0;
    const { kept, labor, profit } = lateProfit({ ...demo, ticketKrw, tickets: count });
    const amount = formatWon(Math.abs(profit));
    const even = amount === "0원";
    const short = ticketsNeeded - count;
    body = (
      <>
        {heading(even ? "더 연 인건비와 거의 같았어요" : profit > 0 ? `더 열어서 약 ${amount} 남았어요` : `더 연 인건비보다 약 ${amount} 모자랐어요`)}
        <dl className="mt-5 divide-y divide-line border-y border-line">
          <Row label={`결제 ${count}건에서 재료비를 뺀 돈`} value={formatWon(kept)} />
          <Row label={`${extendedHours}시간 더 연 인건비`} value={formatWon(labor)} />
        </dl>
        <p className="mt-3 text-sm leading-relaxed text-sub">
          결제 1건을 약 {formatWon(ticketKrw)}으로 보고 재료비 40.7%를 뺐어요. 임대료, 카드 수수료, 공과금은 넣지 않았어요.
        </p>
        <p className="mt-5 rounded-xl bg-mist p-4 leading-relaxed">
          {short > 0
            ? `결제가 ${short}건 더 있었다면 인건비를 넘겼어요. 다음에는 더 많은 가게가 모일 때만 여는 것도 방법이에요.`
            : "하룻밤 결과예요. 몇 번 더 열어 보고 계속할지 정하세요."}
        </p>
      </>
    );
    footer = (
      <>
        <button type="button" className="btn-primary" onClick={editCondition}>다음 조건 정하기</button>
        <button type="button" className="btn-secondary" onClick={() => { setTickets(count); setSettling(true); updateDemo({ lateTickets: null }); }}>결제 건수 고치기</button>
      </>
    );
  } else if (success) {
    const going = demo.goingIds.includes(myStore.id) ? 1 : 0;
    const arrived = demo.usedIds.includes(myStore.id) ? 1 : 0;
    body = (
      <>
        {heading(`${night.label}에 ${confirmed.length}곳이 함께 열어요`)}
        <p className="mt-2 leading-relaxed text-sub">한 곳이 빠져도 모두의 조건이 지켜져요. 손님 지도에도 가게가 나오기 시작했어요.</p>
        <ul className="mt-4 divide-y divide-line">
          {confirmed.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-3">
              <span className="h-3 w-3 rounded-full bg-lamp" aria-hidden="true" />
              <span className="font-semibold">{s.id === myStore.id ? "우리 가게" : s.name}</span>
              <span className="ml-auto text-sm text-sub">{s.cat}</span>
            </li>
          ))}
        </ul>
        <section className="mt-6 rounded-xl bg-mist p-4">
          <h2 className="font-bold">{night.label} 밤에 할 일</h2>
          {demo.opened ? (
            <p role="status" className="mt-2 flex items-center gap-2 font-semibold text-night"><Check size={19} aria-hidden="true" />손님 지도에 영업 중으로 보여요</p>
          ) : (
            <>
              <p className="mb-3 mt-1 text-[15px] text-sub">문을 열고 있다면 손님에게 알려 주세요.</p>
              <button type="button" className="btn-secondary" onClick={() => updateDemo({ opened: true })}>영업 중이라고 알리기</button>
            </>
          )}
          {demo.opened && (
            <p className="mt-3 text-[15px] leading-relaxed">
              오늘의 확인 숫자 <strong className="text-xl tracking-widest">{staffCode(myStore.id, night.key)}</strong>
              <span className="block text-sm text-sub">손님이 가게 QR을 찍으면 직원이 이 숫자를 입력해 확인해요. 손님에게 알려 주지 마세요.</span>
            </p>
          )}
          <p className="mt-3 text-[15px]">올 예정 <strong>{going}팀</strong>, 도착 <strong>{arrived}팀</strong></p>
        </section>
        <button type="button" className="mt-4 min-h-[44px] text-[15px] font-semibold text-sub underline underline-offset-4" onClick={editCondition}>조건 바꾸기</button>
      </>
    );
    footer = (
      <>
        {demo.opened && <button type="button" className="btn-primary" onClick={() => setSettling(true)}>다음 날, 남았는지 확인하기</button>}
        <Link href="/" className={demo.opened ? "btn-secondary" : "btn-primary"}>손님에게 보이는 지도 열기</Link>
        <button type="button" className="btn-secondary" onClick={copyLink}>{copy === "done" ? "링크를 복사했어요" : "손님에게 보낼 링크 복사"}</button>
        {copy === "failed" && <p role="alert" className="text-sm text-crowd">복사하지 못했어요. 손님 지도를 연 뒤 주소창의 주소를 복사해 주세요.</p>}
      </>
    );
  } else {
    const maxN = maxPassingCondition(neighbors, myStore);
    body = (
      <>
        {heading("이번에는 함께 열 가게가 모자랐어요")}
        <p className="mt-2 leading-relaxed text-sub">약속은 없던 일이 됐어요. {night.label}에는 평소처럼 닫으시면 돼요.</p>
        {maxN > 0 && <p className="mt-5 rounded-xl bg-mist p-4 leading-relaxed">조건이 <strong>{maxN}곳 이하</strong>였다면 함께 열 수 있었어요.</p>}
      </>
    );
    footer = <button type="button" className="btn-primary" onClick={editCondition}>조건 바꾸기</button>;
  }

  return (
    <ServiceShell alley={alley} current="owner" map={map} guide={guide} footer={footer}>
      <ol className="mb-5 grid grid-cols-4 gap-2 text-[13px]" aria-label="진행 단계">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={stepNo === i + 1 ? "step" : undefined}
            className={`border-t-4 pt-1.5 ${stepNo >= i + 1 ? "border-night font-bold text-night" : "border-line text-sub"}`}
          >
            {label}
          </li>
        ))}
      </ol>
      {body}
      <AskAlley night={night.key} storeId={myStore.id} needKrw={needKrw} ticketsNeeded={ticketsNeeded} staff={demo.staff} />
    </ServiceShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="mt-5">
      <legend className="mb-2 font-bold">{label}</legend>
      {children}
    </fieldset>
  );
}

function Counter({ value, unit, suffix, min, max, onChange }: {
  value: number; unit: string; suffix?: string; min: number; max: number; onChange: (value: number) => void;
}) {
  const button = "choice grid w-12 place-items-center !px-0 disabled:opacity-40";
  return (
    <div className="mt-6 flex items-center justify-between rounded-xl bg-mist p-3">
      <button type="button" aria-label={`한 ${unit} 줄이기`} className={button} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus size={22} aria-hidden="true" />
      </button>
      <p aria-live="polite" className="text-center"><strong className="text-3xl font-extrabold">{value}{unit}</strong>{suffix}</p>
      <button type="button" aria-label={`한 ${unit} 늘리기`} className={button} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus size={22} aria-hidden="true" />
      </button>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-[15px] text-sub">{label}</dt>
      <dd className="whitespace-nowrap font-bold">{value}</dd>
    </div>
  );
}

function BackButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="-ml-2 -mt-2 mb-1 flex min-h-[44px] items-center gap-1.5 px-2 font-semibold text-sub hover:text-ink">
      <ArrowLeft size={20} aria-hidden="true" />
      {children}
    </button>
  );
}

const QUESTIONS = ["왜 이 요일이 유리해요?", "손님이 어떻게 알고 와요?", "한 가게가 빠지면요?"];

function AskAlley(context: { night: NightKey; storeId: string; needKrw: number; ticketsNeeded: number; staff: number }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setAsked(trimmed);
    setAnswer("");
    setQuestion("");
    try {
      const res = await fetch("/api/alley/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, ...context }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setAnswer((await res.json()).reply);
    } catch {
      setAnswer("답을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 물어봐 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => dialogRef.current?.showModal()} className="mt-5 flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-night">
        <MessageCircle size={19} aria-hidden="true" />
        궁금한 점을 골목에게 물어보기
      </button>
      <dialog ref={dialogRef} aria-labelledby="ask-title" className="w-[min(420px,calc(100%-2rem))] rounded-2xl p-5 text-ink">
        <div className="flex items-center justify-between">
          <h2 id="ask-title" className="text-xl font-extrabold">무엇이 궁금하세요?</h2>
          <button type="button" aria-label="닫기" onClick={() => dialogRef.current?.close()} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-mist">
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        <div aria-live="polite">
          {asked && (
            <div className="mt-3 rounded-xl bg-mist p-4">
              <p className="font-bold">{asked}</p>
              <p className="mt-2 leading-relaxed">{busy ? "답을 찾고 있어요" : answer}</p>
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {QUESTIONS.map((q) => (
            <button key={q} type="button" className="choice text-left" disabled={busy} onClick={() => ask(q)}>{q}</button>
          ))}
        </div>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(question); }}>
          <input aria-label="직접 질문하기" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="예: 달빛상품권도 되나요?" className="min-h-[48px] min-w-0 flex-1 rounded-lg border border-[#aeb7c7] px-3 text-base" />
          <button type="submit" disabled={busy || !question.trim()} className="btn-primary !w-auto shrink-0">묻기</button>
        </form>
      </dialog>
    </>
  );
}
