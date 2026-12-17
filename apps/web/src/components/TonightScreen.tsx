"use client";

import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Navigation } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import AlleyMap, { MapSpot } from "@/components/AlleyMap";
import ServiceShell, { MapGuide, MapView, showFromTop } from "@/components/ServiceShell";
import { AlleyData, CITY_CORE, CROWD_LEVELS, DEFAULT_FOOD_COST_RATIO, FromKey, PledgedStore, Visit } from "@/data/hwayang";
import { currentDemo, deriveDemo, recordVisit, rememberFrom, savedFrom, updateDemo, useDemo } from "@/lib/demo-store";
import { breakEven, countsAsGuidedArrival, decidePledges, formatClock, formatEok, formatMan, formatWon, matchesFilter, metersBetween, metersViaRoute, pickNextStore, pointsAlong, splitByArrival, staffCode, walkMinutes } from "@/lib/engine";

const FILTERS = [
  ["all", "전체"],
  ["meal", "식사"],
  ["bar", "술집"],
  ["voucher", "달빛상품권"],
] as const;

const isFrom = (value: string | null): value is "yajang" | "link" => value === "yajang" || value === "link";

export default function TonightScreen({ alley }: { alley: AlleyData }) {
  const { demo, crowd, myStore, neighbors, night: nightInfo, confirmed } = useDemo(alley);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<MapView>("alley");
  /** 소개 화면에서 "함께 열면" 장면을 보는 중 */
  const [together, setTogether] = useState(false);
  /** 주소의 ?from= 값. 읽기 전에는 null입니다. */
  const [from, setFrom] = useState<FromKey | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  /** 주소를 읽는 일이 끝나기 전에는 소개 화면이 비치지 않게 비워 둡니다. */
  const [checked, setChecked] = useState(false);
  /** 직원에게 보여 주는 확인 화면이 열려 있는 가게 */
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState(false);
  useEffect(() => {
    setCodeInput("");
    setCodeError(false);
  }, [confirmingId]);

  useEffect(() => {
    const url = new URL(location.href);
    const param = url.searchParams.get("from");
    const arrivedId = url.searchParams.get("arrived");
    // 저장된 출발지는 3시간이 지나면 쓰지 않습니다. 가게 QR은 야장 QR을 찍은 탭과 다른 탭에서 열릴 수 있어 localStorage 값을 씁니다.
    const found: FromKey = isFrom(param) ? param : savedFrom(arrivedId ? "local" : "session");
    if (isFrom(param)) rememberFrom(param);

    // 주소에 출발지나 가게 QR이 직접 있고 아직 약속 전이면, 예시로 성사된 상태에서 바로 목록을 엽니다.
    // 저장된 출발지만으로는 바꾸지 않습니다.
    let next = currentDemo();
    if ((isFrom(param) || arrivedId) && next.phase === "plan") {
      updateDemo({ minN: 3, phase: "decided" });
      next = currentDemo();
    }
    if (arrivedId) {
      const { confirmed: now } = deriveDemo(alley, next);
      if (now.some((store) => store.id === arrivedId)) {
        // 집에서 주소만 열어도 도착이 되지 않게, 직원이 확인하는 화면을 먼저 보여 줍니다.
        // 이미 확인한 가게는 다시 확인하지 않습니다.
        if (!next.usedIds.includes(arrivedId)) setConfirmingId(arrivedId);
        moved.current = true;
        setSelectedId(arrivedId);
      }
      // 없는 가게 번호는 처리하지 않고 목록을 보여 줍니다. 주소의 arrived는 어느 쪽이든 지웁니다.
      url.searchParams.delete("arrived");
      try {
        history.replaceState(null, "", url.pathname + url.search);
      } catch {
        // 주소를 못 바꿔도 화면은 그대로입니다.
      }
    }
    setFrom(found);
    setChecked(true);
  }, [alley]);
  const origin = from ?? "direct";

  /** 첫 소개의 손님 보기 버튼은 야장 안내 QR로 들어온 흐름으로 셉니다. 이미 다른 출발지로 들어왔으면 바꾸지 않습니다. */
  function enterFromYajang() {
    if (from === "direct") {
      rememberFrom("yajang");
      try {
        history.replaceState(null, "", "/?from=yajang");
      } catch {
        // 주소를 바꾸지 못해도 이 화면의 흐름은 그대로입니다.
      }
      setFrom("yajang");
    }
    updateDemo({ minN: 3, phase: "decided" });
  }

  const minutesFromYajang = (store: PledgedStore) =>
    walkMinutes(metersViaRoute(alley.route, store));
  const night = nightInfo.label;
  const isOpen = confirmed.length > 0;
  const numbered = confirmed.map((store, i) => ({ store, no: i + 1 }));
  // 소개에서는 약속 상태를 바꾸지 않고 조건이 맞은 장면만 미리 보여 줍니다.
  const example = decidePledges([...neighbors, { ...myStore, n: 3 }]).confirmed;
  const visible = numbered.filter(({ store }) => matchesFilter(store, filter));
  const selected = confirmed.find((s) => s.id === selectedId) ?? null;
  const { reachable, tooLate } = splitByArrival(confirmed, demo.clockMin, minutesFromYajang);
  const arrivalOf = new Map([...reachable, ...tooLate].map(({ store, arrivalMin }) => [store.id, arrivalMin]));
  const reachableIds = new Set(reachable.map(({ store }) => store.id));

  function select(id: string | null) {
    moved.current = true;
    setConfirmingId(null);
    setView("alley");
    setSelectedId(id);
  }

  // 목록과 상세를 오갈 때 화면 읽기 프로그램과 키보드 위치를 제목으로 옮깁니다.
  useEffect(() => {
    if (moved.current) showFromTop(headingRef.current);
  }, [selectedId, together, confirmingId]);

  // 안내 목록을 본 것을 한 번만 기록합니다.
  useEffect(() => {
    if (isOpen && from && selected === null) {
      recordVisit(from, { viewed: true });
      if (from !== "direct") rememberFrom(from);
    }
  }, [isOpen, from, selected]);

  /** 직원이 확인 버튼을 눌렀을 때만 도착을 기록합니다. */
  function confirmArrival(id: string) {
    // 지금은 브라우저 안에서만 맞춰 봅니다. 시범에서는 서버가 확인해야 합니다.
    if (codeInput !== staffCode(id, nightInfo.key)) {
      setCodeError(true);
      return;
    }
    const f = savedFrom("local");
    const now = currentDemo();
    if (!now.usedIds.includes(id)) {
      updateDemo({ usedIds: [...now.usedIds, id] });
      recordVisit(f, { arrived: true });
    }
    setFrom(f);
    setConfirmingId(null);
  }

  const used = selected !== null && demo.usedIds.includes(selected.id);
  const next = used && !demo.late ? pickNextStore(selected, reachable.map(({ store }) => store)) : null;
  const crowdSize = 60 + CROWD_LEVELS.indexOf(crowd) * 30;
  const at = ({ lat, lng }: { lat: number; lng: number }) => ({ lat, lng });

  const spots: MapSpot[] = [
    ...alley.crowdPlaces.map((p, i) => ({ ...at(p), name: p.name, level: i === 0 ? crowd : p.level })),
    ...(isOpen ? [{ ...at(alley.center), name: `화양사거리 ${confirmed.length}곳 열림`, level: "lit" as const }] : []),
  ];
  const map =
    view === "seoul" ? (
      <AlleyMap
        label="서울 밤 지도"
        info={Object.fromEntries(
          spots.map((s) => [
            s.name,
            s.level === "lit"
              ? { title: s.name, lines: ["조건이 맞아 자정까지 함께 여는 골목이에요."], meaning: "우리 골목을 누르면 여는 가게와 가는 길을 볼 수 있어요." }
              : { title: s.name, value: s.level, lines: ["지금 이곳에 사람이 모인 정도예요. (예시)"] },
          ])
        )}
        spots={spots} focus={spots.map(at)} compactFocus={CITY_CORE} />
    ) : (
      <AlleyMap
        label="화양사거리 골목 지도"
        info={{
          [`건대 달빛야장 (${crowd})`]: {
            title: "건대 달빛야장",
            value: crowd,
            lines: ["지금 야장 쪽에 사람이 모인 정도예요. (예시)", `우리 골목까지 걸어서 약 ${walkMinutes(alley.routeMeters)}분이에요.`],
          },
          ...Object.fromEntries(
            confirmed.map((s) => [
              s.id,
              { title: s.name, lines: [`${s.cat}, 야장에서 걸어서 약 ${minutesFromYajang(s)}분`, ...(s.benefit ? [`혜택: ${s.benefit}`] : [])] },
            ])
          ),
        }}
        pins={(selected ? numbered : visible).map(({ store, no }) => ({
          ...at(store),
          id: store.id,
          name: store.name,
          mark: String(no),
          lit: true,
          selected: store.id === selected?.id,
          showName: store.id === selected?.id || store.id === next?.id,
        }))}
        zones={[
          { ...alley.yajang, radius: crowdSize, tone: "crowd" },
          { ...alley.center, radius: 170, tone: "lamp" },
        ]}
        places={[
          { ...alley.yajang, name: `건대 달빛야장 (${crowd})`, tone: "crowd" },
        ]}
        route={!demo.late ? alley.route : undefined}
        link={selected && next ? [at(selected), at(next)] : undefined}
        focus={
          selected ? (next ? [at(selected), at(next)] : [at(selected)]) : [alley.yajang, alley.center, ...confirmed.map(at)]
        }
        compactFocus={!selected ? confirmed.map(at) : undefined}
        onSelect={select}
      />
    );
  const guide: MapGuide = {
    range: { view, onView: setView },
    ...(view === "seoul"
      ? {
          title: "지금 서울에서 붐비는 곳과 함께 연 골목이에요",
          legend: [
            { mark: "dot", color: "#ff6a52", text: "클수록 붐벼요 (예시)" },
            { mark: "dot", color: "#ffb81c", text: "함께 연 골목" },
          ],
        }
      : {
            legend: [
              { mark: "dot", color: "#ff6a52", text: "달빛야장" },
              ...(next
                ? [{ mark: "link" as const, color: "#6fe0b0", text: "다음 가게" }]
                : demo.late
                  ? []
                  : [{ mark: "line" as const, color: "#ffb81c", text: "걷는 길" }]),
              { mark: "dot", color: "#ffb81c", text: "지금 여는 가게" },
            ],
        }),
  };

  if (!checked) return <div className="h-[100dvh]" aria-busy="true" />;

  if (!isOpen) {
    const minutes = walkMinutes(alley.routeMeters);
    const meters = Math.round(alley.routeMeters / 10) * 10; // 10m 단위
    const labelSpot = { lat: alley.center.lat + 0.0019, lng: alley.center.lng }; // 가게 점을 가리지 않게 원의 위쪽 끝
    const mine = alley.areas.find((a) => a.kind === "mine")!;
    const hub = alley.areas.find((a) => a.kind === "yajang")!;
    const times = (hub.perStore / mine.perStore).toFixed(1);
    const drop = Math.round((1 - mine.now / mine.before) * 100);
    const halfway = pointsAlong(alley.route, alley.routeMeters * 0.58)[0] ?? alley.center;
    const walk = `걸어서 ${minutes}분, 약 ${meters}m`;
    const labor =
      breakEven({ closeHour: 22, staff: 1, is5Plus: false, ticketKrw: 1 }).needKrw * (1 - DEFAULT_FOOD_COST_RATIO);
    return (
      <ServiceShell
        alley={alley}
        current="intro"
        guide={{
          legend: together
            ? [
                { mark: "dot", color: "#ffb81c", text: "함께 여는 가게" },
                { mark: "line", color: "#ffb81c", text: "야장에서 오는 길" },
              ]
            : [
                { mark: "dot", color: "#ff6a52", text: "원이 클수록 가게당 밤 9시~자정 매출이 많아요" },
                { mark: "link", color: "#6fe0b0", text: "손님이 왔으면 하는 길" },
              ],
        }}
        map={
          <AlleyMap
            label={together ? "함께 열어 불이 켜진 화양사거리 골목 지도" : "야장 옆 상권과 우리 골목의 밤 매출 지도"}
            bubbles={[
              { ...alley.yajang, id: "hub", share: 1, value: formatMan(hub.perStore), name: "건대 가게당", tone: "crowd" },
              ...(together ? [] : [{ ...at(alley.center), id: "mine", share: mine.perStore / hub.perStore, value: formatMan(mine.perStore), name: "우리 골목 가게당", tone: "dim" as const }]),
            ]}
            pins={together ? example.map((s) => ({ ...at(s), id: s.id, name: s.name, mark: "", lit: true })) : []}
            zones={together ? [{ ...alley.center, radius: 170, tone: "lamp" }] : []}
            places={[{ lat: halfway.lat, lng: halfway.lng, name: walk, tone: "walk" }, ...(together ? [{ ...labelSpot, name: `${example.length}곳이 자정까지` }] : [])]}
            info={{
              hub: {
                title: "야장 옆 건대입구역의 밤 매출",
                value: `가게당 ${formatMan(hub.perStore)}`,
                lines: ["2026년 2분기 석 달, 밤 9시~자정 외식 매출", `상권 전체는 ${formatEok(hub.now)}이에요.`, `가게당 우리 골목의 약 ${times}배예요.`],
                meaning: "밤에 쓰는 손님은 이미 가까이에 있어요. 이 손님이 우리 골목까지 오게 하려는 거예요.",
              },
              mine: {
                title: "화양사거리 우리 골목의 밤 매출",
                value: `가게당 ${formatMan(mine.perStore)}`,
                lines: ["2026년 2분기 석 달, 밤 9시~자정 외식 매출", `골목 전체는 ${formatEok(mine.now)}이에요. 2022년 ${formatEok(mine.before)}에서 ${drop}% 줄었어요.`],
                meaning: "가게가 일찍 닫으면 손님이 걸어와도 갈 곳이 없어요.",
              },
              [walk]: {
                title: "야장에서 우리 골목까지",
                value: `약 ${meters}m`,
                lines: [`실제 걷는 길로 약 ${minutes}분이에요.`],
                meaning: together ? "열린 가게가 있으니 이 길을 손님 지도에 보여 줄 수 있어요." : "손님이 올 수 있는 거리예요. 지금은 올 이유가 부족해요.",
              },
              [`${example.length}곳이 자정까지`]: {
                title: "함께 열기로 한 밤",
                lines: [`조건이 맞은 가게가 ${example.length}곳이에요. 한 곳이 빠져도 나머지 가게의 조건이 지켜져요.`],
                meaning: "혼자 열 때의 위험을 나누는 거예요. 매출이 늘지는 실제로 열어 보며 확인해요.",
              },
              ...Object.fromEntries(
                example.map((s) => [s.id, { title: s.name, lines: [`${s.cat}, 자정까지 열어요.`, ...(s.benefit ? [`혜택: ${s.benefit}`] : [])] }])
              ),
            }}
            route={together ? alley.route : undefined}
            link={together ? undefined : alley.route}
            snug
            focus={[alley.yajang, labelSpot, ...example.map(at)]}
          />
        }
        footer={
          together ? (
            <>
              <Link href="/owner" className="btn-primary">사장님이 약속하는 과정 보기</Link>
              <button type="button" className="btn-secondary" onClick={enterFromYajang}>
                손님에게 보이는 지도 보기
              </button>
            </>
          ) : (
            <button type="button" className="btn-primary" onClick={() => { moved.current = true; setTogether(true); }}>
              {example.length}곳이 함께 열면?
            </button>
          )
        }
      >
        {together ? (
          <>
            <button type="button" onClick={() => setTogether(false)} className="-ml-2 -mt-2 mb-2 flex min-h-[44px] items-center gap-1.5 px-2 font-semibold text-sub hover:text-ink">
              <ArrowLeft size={20} aria-hidden="true" />
              혼자일 때
            </button>
            <h1 ref={headingRef} tabIndex={-1} className="text-[28px] font-extrabold leading-snug outline-none">
              {example.length}곳이 함께 약속하니 골목에 불이 켜졌어요
            </h1>
            <p className="mt-4 rounded-xl bg-[#fff3d1] p-4 text-lg font-bold leading-snug">&ldquo;3곳 이상 열면 나도 열게요&rdquo;</p>
            <p className="mt-3 text-[17px] leading-relaxed">
              사장님마다 이렇게 조건을 걸어요. 모두의 조건이 맞은 밤에만 함께 열고, 안 맞으면 평소처럼 닫아요. 손님은 한 곳이 안 맞아도 옆 가게에서 고를 수 있어요.
            </p>
          </>
        ) : (
          <>
            <h1 ref={headingRef} tabIndex={-1} className="text-[28px] font-extrabold leading-snug outline-none">
              야장에 온 손님을 우리 골목까지 오게 하려고 해요
            </h1>
            <p className="mt-4 text-[17px] leading-relaxed">
              야장 옆 건대는 가게당 밤 매출이 우리 골목의 <strong>약 {times}배</strong>예요. 걸어서 {minutes}분 거리지만 우리 골목 가게는 일찍 닫아요.
            </p>
            <p className="mt-3 text-[17px] leading-relaxed">
              혼자 2시간 더 열었다가 손님이 없으면 직원 1명 인건비 <strong>{formatWon(labor)}</strong>을 손해 보거든요.
            </p>
            <p className="mt-3 text-[17px] leading-relaxed">그래서 옆 가게와 함께 여는 약속을 만들어요.</p>
          </>
        )}
      </ServiceShell>
    );
  }

  if (selected) {
    const going = demo.goingIds.includes(selected.id);
    const tooLateNow = !reachableIds.has(selected.id);
    const arrival = arrivalOf.get(selected.id) ?? demo.clockMin;
    const confirming = confirmingId === selected.id && !used;
    const directions = `https://map.kakao.com/link/to/${encodeURIComponent(selected.name)},${selected.lat},${selected.lng}`;

    return (
      <ServiceShell alley={alley}
        current="tonight"
        map={map}
      guide={guide}
        footer={
          used ? undefined : confirming ? (
            <form onSubmit={(event) => { event.preventDefault(); confirmArrival(selected.id); }}>
              <label htmlFor="staff-code" className="block font-bold">직원 확인: 오늘의 숫자 4자리</label>
              <input
                id="staff-code"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoComplete="off"
                value={codeInput}
                onChange={(event) => { setCodeInput(event.target.value.replace(/\D/g, "")); setCodeError(false); }}
                aria-invalid={codeError}
                aria-describedby={codeError ? "staff-error" : undefined}
                className="mt-2 min-h-[48px] w-full rounded-xl border border-[#aeb7c7] px-4 text-center text-2xl font-bold tracking-[0.5em]"
              />
              {codeError && (
                <p id="staff-error" role="alert" className="mt-2 text-[15px] font-semibold text-crowd">
                  숫자가 맞지 않아요. 가게 직원에게 오늘의 숫자를 물어보고 4자리를 다시 입력해 주세요.
                </p>
              )}
              <p className="mb-3 mt-2 text-xs text-sub">숫자는 가게 직원만 알아요. 직원이 직접 눌러요.</p>
              <button type="submit" className="btn-primary">직원 확인</button>
            </form>
          ) : (
            <>
              {!demo.late && !tooLateNow && (
                <a className="btn-primary" href={directions} target="_blank" rel="noreferrer" onClick={() => recordVisit(origin, { directions: true })}>
                  <Navigation size={19} aria-hidden="true" />
                  길찾기
                  <span className="sr-only">(카카오맵 새 창)</span>
                </a>
              )}
              <button type="button" className="btn-secondary" onClick={() => setConfirmingId(selected.id)}>
                가게 QR 찍어 보기 (시연)
              </button>
              <p className="text-center text-[13px] text-sub">가게 계산대의 QR을 찍으면 직원 확인 화면이 열리고, 직원이 확인하면 도착으로 기록돼요.</p>
            </>
          )
        }
      >
        {confirming ? (
          <>
            <button type="button" onClick={() => setConfirmingId(null)} className="-ml-2 -mt-2 mb-2 flex min-h-[44px] items-center gap-1.5 px-2 font-semibold text-sub hover:text-ink">
              <ArrowLeft size={20} aria-hidden="true" />
              돌아가기
            </button>
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold leading-snug outline-none">직원에게 이 화면을 보여 주세요</h1>
            <div className="mt-3 rounded-xl bg-[#fff3d1] p-4">
              <p className="text-2xl font-extrabold leading-snug">{selected.name}</p>
              <p className="mt-1 text-lg font-extrabold leading-snug">{selected.benefit || "오늘 혜택은 없는 가게예요"}</p>
              <p className="mt-3 text-[15px] text-sub">시연 시각 밤 {formatClock(demo.clockMin)}</p>
            </div>
          </>
        ) : (
          <>
        <button type="button" onClick={() => select(null)} className="-ml-2 -mt-2 mb-2 flex min-h-[44px] items-center gap-1.5 px-2 font-semibold text-sub hover:text-ink">
          <ArrowLeft size={20} aria-hidden="true" />
          가게 목록
        </button>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold outline-none">{selected.name}</h1>
        <p className="mt-1 text-sub">
          {selected.cat}, {selected.id === myStore.id && demo.opened ? "지금 영업 중, " : ""}자정까지 열어요
        </p>

        {used ? (
          <div role="status" className="mt-5 rounded-xl bg-[#fff3d1] p-5">
            <p className="flex items-center gap-2 font-bold"><Check size={20} aria-hidden="true" />{selected.benefit ? "혜택을 썼어요" : "도착을 확인했어요"}</p>
            {selected.benefit && <p className="mt-3 text-xl font-extrabold leading-snug">{selected.benefit}</p>}
            {countsAsGuidedArrival(demo.visits[origin]) && <ArrivalQuestion from={origin} visit={demo.visits[origin]} />}
          </div>
        ) : (
          <>
            {tooLateNow && (
              <p role="status" className="mt-4 rounded-xl bg-[#fdebe7] p-3 font-bold text-crowd">
                지금 가면 늦어요. 주문 마감 10분 전까지는 도착해야 해요.
              </p>
            )}
            <dl className="mt-5 grid grid-cols-[5.5rem_1fr] gap-y-3 text-[15px]">
              {selected.benefit && (<><dt className="text-sub">오늘 혜택</dt><dd className="font-bold">{selected.benefit}</dd></>)}
              {selected.menu && (<><dt className="text-sub">대표 메뉴</dt><dd>{selected.menu}</dd></>)}
              <dt className="text-sub">가는 시간</dt><dd>달빛야장에서 걸어서 약 {minutesFromYajang(selected)}분</dd>
              <dt className="text-sub">도착과 마감</dt><dd>{formatClock(arrival)} 도착, 주문 마감 {formatClock(selected.lastOrder)}</dd>
              <dt className="text-sub">달빛상품권</dt><dd>{selected.voucher ? "쓸 수 있어요" : "쓸 수 없어요"}</dd>
            </dl>
            <button
              type="button"
              className="choice mt-5 flex w-full items-center justify-center gap-2"
              aria-pressed={going}
              onClick={() =>
                updateDemo({
                  goingIds: going ? demo.goingIds.filter((id) => id !== selected.id) : [...demo.goingIds, selected.id],
                })
              }
            >
              {going && <Check size={18} aria-hidden="true" />}
              {going ? "가게에 갈 예정이라고 알렸어요" : "갈 예정이라고 알리기"}
            </button>
          </>
        )}

        {next && (
          <section className="mt-7">
            <h2 className="font-bold">한 곳 더 들른다면</h2>
            <StoreRow
              store={next}
              no={numbered.find(({ store }) => store.id === next.id)!.no}
              distance={`여기서 걸어서 약 ${walkMinutes(metersBetween(selected, next))}분`}
              onClick={() => select(next.id)}
            />
          </section>
        )}
          </>
        )}
      </ServiceShell>
    );
  }

  const rows = visible.map(({ store, no }) => ({ store, no, arrival: arrivalOf.get(store.id) ?? demo.clockMin }));
  const canGo = rows.filter(({ store }) => reachableIds.has(store.id));
  const missed = rows.filter(({ store }) => !reachableIds.has(store.id));
  const benefitCount = reachable.filter(({ store }) => store.benefit).length;
  // 걸어갈 이유는 확인된 것만 적습니다. 좌석, 분위기, 손님 수는 자료가 없어 말하지 않습니다.
  // 주문할 수 있는 곳이 몇 곳인지는 제목이, 도착 시각은 각 가게가 말하므로 여기서는 되풀이하지 않습니다.
  const walks = reachable.map(({ store }) => minutesFromYajang(store));
  const [fastest, slowest] = [Math.min(...walks), Math.max(...walks)];
  const range = fastest === slowest ? `약 ${fastest}분` : `${fastest}~${slowest}분`;
  const row = ({ store, no, arrival }: (typeof rows)[number], late: boolean) => (
    <li key={store.id}>
      <StoreRow store={store} no={no} arrival={arrival} late={late} distance={`야장에서 걸어서 약 ${minutesFromYajang(store)}분`} onClick={() => select(store.id)} />
    </li>
  );

  return (
    <ServiceShell alley={alley} current="tonight" map={map}
      guide={guide}>
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold leading-snug outline-none">
        {reachable.length > 0 ? `지금 출발하면 ${reachable.length}곳에서 주문할 수 있어요` : "지금 출발하면 주문할 수 있는 곳이 없어요"}
      </h1>
      <p className="mt-2 leading-relaxed text-sub">
        {demo.late
          ? "주민들 쉴 시간이라 오늘은 그만 보낼게요. 이미 골목에 계신다면 자정까지 머무르실 수 있어요."
          : reachable.length === 0
            ? "늦은 가게를 누르면 주문 마감 시각을 볼 수 있어요."
            : `${crowd === "붐빔" ? "지금 야장이 많이 붐벼요. " : crowd === "약간 붐빔" ? "지금 야장이 조금 붐벼요. " : ""}야장에 자리가 없거나 앉아서 한 잔 더 하고 싶다면, 걸어서 ${range} 거리의 가게를 골라 보세요. 자리가 있는지는 알려 드리지 못해요.`}
      </p>
      {!demo.late && benefitCount > 0 && <p className="mt-2 text-[15px] font-semibold">오늘 혜택이 있는 곳이 {benefitCount}곳이에요.</p>}
      <div role="group" aria-label="가게 종류" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 py-1">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" className="choice !min-h-[44px] shrink-0 !rounded-full !px-4" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>
      {canGo.length > 0 && <ul className="mt-2 divide-y divide-line">{canGo.map((r) => row(r, false))}</ul>}
      {missed.length > 0 && (
        <section className="mt-5" aria-labelledby="too-late">
          <h2 id="too-late" className="font-bold">지금 가면 늦는 곳</h2>
          <p className="text-sm text-sub">도착이 주문 마감 10분 전을 넘겨요.</p>
          <ul className="mt-1 divide-y divide-line">{missed.map((r) => row(r, true))}</ul>
        </section>
      )}
      <p className="mt-4 text-[13px] text-sub">서울 열린데이터 형식에 맞춘 예시예요. 실제 가게 정보가 아니에요. 걷는 길 © OpenStreetMap contributors</p>
    </ServiceShell>
  );
}

const ANSWERS = [["yes", "네"], ["no", "아니요"], ["unsure", "모르겠어요"]] as const;

/** 도착한 뒤 건너뛸 수 있는 질문 하나. 답은 이 브라우저의 시연 기록에만 남습니다. */
function ArrivalQuestion({ from, visit }: { from: FromKey; visit?: Visit }) {
  const [skipped, setSkipped] = useState(false);
  if (visit?.answer) return <p role="status" className="mt-4 text-[15px] text-sub">답해 주셔서 고마워요.</p>;
  if (skipped) return null;
  return (
    <fieldset className="mt-5 border-t border-[#e8d9a8] pt-4">
      <legend className="font-bold leading-snug">안내가 없었어도 이 골목에 오셨을까요?</legend>
      <div className="mt-3 flex flex-col gap-2">
        {ANSWERS.map(([key, label]) => (
          <button key={key} type="button" className="choice" onClick={() => recordVisit(from, { arrived: true, answer: key })}>{label}</button>
        ))}
        <button type="button" className="min-h-[44px] text-[15px] font-semibold text-sub underline underline-offset-4" onClick={() => setSkipped(true)}>건너뛰기</button>
      </div>
    </fieldset>
  );
}

function StoreRow({ store, no, distance, arrival, late = false, onClick }: { store: PledgedStore; no: number; distance: string; arrival?: number; late?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-4 text-left hover:bg-mist">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lamp text-[15px] font-extrabold" aria-hidden="true">{no}</span>
      <span className="min-w-0 flex-1">
        <span className="block"><strong className="text-[17px]">{store.name}</strong> <span className="text-sm text-sub">{store.cat}</span></span>
        {store.menu && <span className="mt-1 block text-[15px]">대표 메뉴 {store.menu}</span>}
        {store.benefit && <span className="mt-1 block text-[15px]">오늘 혜택 {store.benefit}</span>}
        <span className="mt-1 block text-[15px] font-semibold">
          {arrival !== undefined ? `${formatClock(arrival)} 도착, ` : ""}주문 마감 {formatClock(store.lastOrder)}
        </span>
        {late && <span className="mt-0.5 block text-[15px] font-bold text-crowd">지금 가면 늦어요</span>}
        <span className="mt-1 block text-sm text-sub">{distance}{store.voucher ? ", 달빛상품권 가능" : ""}</span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-sub" aria-hidden="true" />
    </button>
  );
}
