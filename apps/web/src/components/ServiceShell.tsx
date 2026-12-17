"use client";

import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { AlleyData, CROWD_LEVELS } from "@/data/hwayang";
import { resetDemo, setClock, updateDemo, useDemo } from "@/lib/demo-store";
import { staffCode } from "@/lib/engine";

/** 패널 내용이 바뀌면 맨 위로 올리고 새 제목에 초점을 둡니다. */
export function showFromTop(heading: HTMLElement | null) {
  heading?.focus({ preventScroll: true });
  heading?.closest("[data-panel]")?.scrollTo(0, 0);
}

export type MapView = "seoul" | "alley";

export interface MapGuide {
  /** 화면 제목만으로 읽을 수 없는 지도에만 붙이는 한 문장 */
  title?: string;
  legend: Array<{ mark: "spike" | "dashed" | "dot" | "line" | "link"; color: string; text: string }>;
  /** 없으면 지도 범위 버튼을 숨깁니다. */
  range?: { view: MapView; onView: (view: MapView) => void };
}

/** 지도 위에 붙는 읽는 법. 지도를 가리지 않게 따로 자리를 둡니다. */
function GuideBar({ title, legend }: MapGuide) {
  return (
    <div className="bg-ink px-4 py-2.5 text-white">
      <div>
        {title && <p className="mb-1 text-[15px] font-bold leading-snug">{title}</p>}
        <ul className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-[13px] text-[#d5dcec]">
          {legend.map(({ mark, color, text }) => (
            <li key={text} className="flex items-center gap-1.5">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                {mark === "spike" && <path d="M2 13 L7 1 L12 13 Z" fill={color} />}
                {mark === "dashed" && <path d="M2 13 L7 1 L12 13" fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="3 2" />}
                {mark === "dot" && <circle cx="7" cy="7" r="5" fill={color} />}
                {(mark === "line" || mark === "link") && (
                  <path d="M0 7 H14" stroke={color} strokeWidth="4" strokeDasharray={mark === "link" ? "4 2" : undefined} />
                )}
              </svg>
              {text}
            </li>
          ))}
          <li className="font-semibold text-white">표시를 누르면 설명이 나와요</li>
        </ul>
      </div>
    </div>
  );
}

function ViewToggle({ view, onView }: NonNullable<MapGuide["range"]>) {
  return (
    <div role="group" aria-label="지도 범위" className="absolute left-3 top-3 z-10 flex rounded-lg bg-ink p-1 shadow-lg">
      {([["seoul", "서울 전체"], ["alley", "우리 골목"]] as const).map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={view === key}
          onClick={() => onView(key)}
          className={`min-h-[40px] rounded-md px-3 text-sm font-bold ${view === key ? "bg-white text-ink" : "text-white hover:bg-[#3b4b75]"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

type Screen = "intro" | "tonight" | "owner" | "report";

const SCREENS: Array<{ key: Screen; href: string; label: string }> = [
  { key: "tonight", href: "/", label: "손님" },
  { key: "owner", href: "/owner", label: "사장님" },
  { key: "report", href: "/report", label: "운영사" },
];

export function ServiceHeader({ alley, current }: { alley: AlleyData; current: Screen }) {
  return (
    <header className="relative z-20 flex items-center gap-2 border-b border-line bg-white px-4 sm:gap-5 print:hidden">
      <Link href="/" className="mr-auto whitespace-nowrap text-[15px] font-extrabold sm:mr-0 sm:text-lg">
        말하는 밤골목
      </Link>
      <nav aria-label="화면 선택" className="flex sm:mr-auto sm:gap-1">
        {SCREENS.map(({ key, href, label }) => (
          <Link
            key={key}
            href={href}
            aria-current={current === key ? "page" : undefined}
            className={`flex min-h-[44px] items-center whitespace-nowrap border-b-[3px] px-1.5 text-sm font-bold sm:px-2 sm:text-[15px] ${
              current === key ? "border-night text-night" : "border-transparent text-sub hover:text-ink"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <DemoTools alley={alley} />
    </header>
  );
}

/** 지도와 안내 패널. 넓은 화면은 좌우, 휴대폰은 위아래로 놓습니다. */
export default function ServiceShell({
  alley,
  current,
  map,
  guide,
  children,
  footer,
}: {
  alley: AlleyData;
  current: Screen;
  map: ReactNode;
  guide: MapGuide;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex h-[100dvh] flex-col">
      <ServiceHeader alley={alley} current={current} />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row-reverse">
        <div className="flex h-[48%] min-h-0 flex-col md:h-auto md:flex-1">
          <GuideBar {...guide} />
          <div className="relative z-0 min-h-0 flex-1">
            {map}
            {guide.range && <ViewToggle {...guide.range} />}
          </div>
        </div>
        <main className="flex min-h-0 flex-1 flex-col bg-white md:w-[400px] md:flex-none md:border-r md:border-line">
          <div data-panel className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {footer && (
            <div className="flex flex-col gap-2 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              {footer}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

const CLOCKS = [[22 * 60, "밤 10시"], [23 * 60, "밤 11시"], [23 * 60 + 30, "밤 11시 30분"]] as const;

function DemoTools({ alley }: { alley: AlleyData }) {
  const { demo, crowd, confirmed, night } = useDemo(alley);
  return (
    <details className="relative">
      <summary
        aria-label="시연 설정"
        className="flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 px-1 text-sm text-sub hover:text-ink [&::-webkit-details-marker]:hidden"
      >
        <SlidersHorizontal size={18} aria-hidden="true" />
        <span className="hidden sm:inline">시연 설정</span>
      </summary>
      <div className="absolute right-0 top-full z-30 flex max-h-[75dvh] w-72 flex-col gap-4 overflow-y-auto rounded-xl border border-line bg-white p-4 shadow-xl">
        <p className="text-sm text-sub">발표할 때 상황을 바꾸는 도구예요. 실제 서비스에는 나오지 않아요.</p>
        <fieldset>
          <legend className="mb-2 text-sm font-bold">야장 혼잡도</legend>
          <div className="grid grid-cols-2 gap-2">
            {CROWD_LEVELS.map((level) => (
              <button key={level} type="button" className="choice" aria-pressed={crowd === level} onClick={() => updateDemo({ crowd: level })}>
                {level}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-bold">지금 시각</legend>
          <div className="grid grid-cols-2 gap-2">
            {CLOCKS.map(([min, label], i) => (
              <button key={min} type="button" className={`choice ${i === 2 ? "col-span-2" : ""}`} aria-pressed={demo.clockMin === min} onClick={() => setClock(min)}>{label}</button>
            ))}
          </div>
        </fieldset>
        {confirmed.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-bold">가게 직원만 아는 오늘의 숫자</p>
            <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
              {confirmed.map((store) => (
                <Fragment key={store.id}>
                  <dt>{store.name}</dt>
                  <dd className="font-bold">{staffCode(store.id, night.key)}</dd>
                </Fragment>
              ))}
            </dl>
          </div>
        )}
        <button type="button" className="btn-secondary" onClick={resetDemo}>처음 상태로 되돌리기</button>
      </div>
    </details>
  );
}
