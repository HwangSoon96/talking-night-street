"use client";

import React, { useMemo, useState } from "react";
import KakaoAlleyMap, { RealPlacePin } from "@/components/KakaoAlleyMap";
import {
  AVG_TICKET_KRW,
  CrowdLevel,
  DROPS,
  DropKey,
  MENUS,
  MenuKey,
  MOODS,
  MoodKey,
  NEIGHBOR_STORES,
  SEOUL_SPIKES,
  StoreItem,
} from "@/data/hwayang";
import {
  breakEven,
  decidePledges,
  formatWon,
  maxPassingCondition,
  pickRelayStore,
} from "@/lib/engine";

interface ChatMessage {
  role: "alley" | "user";
  text: string;
  showCalc?: boolean;
}

export default function AlleyLightsApp() {
  const [mode, setMode] = useState<"merchant" | "customer">("merchant");
  const [zoomView, setZoomView] = useState<"seoul" | "local">("local");
  const [selectedSpike, setSelectedSpike] = useState<string>("hwayang");

  // Merchant inputs & state
  const [closeHour, setCloseHour] = useState<number>(22);
  const [staff, setStaff] = useState<number>(1);
  const [is5Plus, setIs5Plus] = useState<boolean>(false);
  const [minN, setMinN] = useState<number>(3);
  const [menuKey, setMenuKey] = useState<MenuKey>("kimchi");
  const [moodKey, setMoodKey] = useState<MoodKey>("soup");
  const [dropKey, setDropKey] = useState<DropKey>("side20k");
  const [decided, setDecided] = useState<boolean>(false);
  const [opened, setOpened] = useState<boolean>(false);
  const [shared, setShared] = useState<boolean>(false);
  const [mapDone, setMapDone] = useState<boolean>(false);

  // Customer & shared live signals
  const [crowd, setCrowd] = useState<CrowdLevel>("normal");
  const [late, setLate] = useState<boolean>(false);
  const [entry, setEntry] = useState<"dinner" | "yajang">("yajang");
  const [filter, setFilter] = useState<"all" | MoodKey | "voucher">("all");
  const [selectedStoreId, setSelectedStoreId] = useState<string>("me");
  const [wishCount, setWishCount] = useState<number>(23);
  const [wishedIds, setWishedIds] = useState<string[]>([]);
  const [qrCount, setQrCount] = useState<number>(0);
  const [qrDoneStoreId, setQrDoneStoreId] = useState<string | null>(null);
  const [relayTargetId, setRelayTargetId] = useState<string | null>(null);
  const [realPlacesCount, setRealPlacesCount] = useState<number>(0);

  // Chat state
  const [chatInput, setChatInput] = useState<string>("");
  const [chatBusy, setChatBusy] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const { needKrw, ticketsNeeded } = useMemo(
    () => breakEven({ closeHour, staff, is5Plus }),
    [closeHour, staff, is5Plus]
  );

  const myStoreBase: Omit<StoreItem, "n"> = useMemo(
    () => ({
      id: "me",
      name: "사장님 가게",
      cat: "한식",
      mood: moodKey,
      menu: MENUS[menuKey],
      drop: DROPS[dropKey].label,
      left: 10,
      voucher: true,
      lat: 37.5458,
      lng: 127.071,
      address: "서울 광진구 화양동 능동로13길 인근",
      kakaoPlaceQuery: "광진구 화양사거리 한식",
    }),
    [moodKey, menuKey, dropKey]
  );

  const { sorted, bestCount, confirmed } = useMemo(
    () => decidePledges([...NEIGHBOR_STORES, { ...myStoreBase, n: minN }]),
    [myStoreBase, minN]
  );

  const { maxN } = useMemo(
    () => maxPassingCondition(NEIGHBOR_STORES, myStoreBase),
    [myStoreBase]
  );

  const ok = bestCount > 0;
  const lit = decided && ok;

  const filteredStores = useMemo(() => {
    return confirmed.filter((st) => {
      if (filter === "all") return true;
      if (filter === "voucher") return st.voucher;
      return st.mood === filter;
    });
  }, [confirmed, filter]);

  const filteredIds = useMemo(
    () => new Set(filteredStores.map((s) => s.id)),
    [filteredStores]
  );

  const activeStore = useMemo(
    () =>
      confirmed.find((s) => s.id === selectedStoreId) ??
      confirmed[0] ?? { ...myStoreBase, n: minN },
    [confirmed, selectedStoreId, myStoreBase, minN]
  );

  const relayStore = useMemo(
    () =>
      relayTargetId
        ? confirmed.find((s) => s.id === relayTargetId) ?? null
        : null,
    [relayTargetId, confirmed]
  );

  const estRev = qrCount * AVG_TICKET_KRW;
  const revPct =
    staff === 0
      ? qrCount > 0
        ? 100
        : 0
      : Math.min(100, Math.round((estRev / Math.max(needKrw, 1)) * 100));
  const revReached = staff === 0 ? qrCount > 0 : estRev >= needKrw;

  const selectedSpikeInfo =
    SEOUL_SPIKES.find((s) => s.id === selectedSpike) ?? SEOUL_SPIKES[7];

  async function askAlley(question: string, showCalc = false) {
    const trimmed = question.trim();
    if (!trimmed || chatBusy) return;
    setChatBusy(true);
    setChatInput("");
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    try {
      const res = await fetch("/api/alley/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          wishCount,
          needKrw,
          ticketsNeeded,
          staff,
          is5Plus,
          crowd,
          bestCount,
          lit,
          qrCount,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "alley", text: data.reply, showCalc },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "alley",
          text: "잠시 연결이 불안정해요. 다시 한 번 눌러 주세요.",
          showCalc,
        },
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  function handleWishStore(storeId: string) {
    if (wishedIds.includes(storeId)) return;
    setWishedIds((prev) => [...prev, storeId]);
    setWishCount((prev) => prev + 1);
  }

  function handleScanQr(store: StoreItem) {
    if (store.id === "me") setQrCount((prev) => prev + 1);
    const next = pickRelayStore(store, confirmed);
    setQrDoneStoreId(store.id);
    setRelayTargetId(next ? next.id : null);
  }

  function handleReset() {
    setMode("merchant");
    setZoomView("local");
    setSelectedSpike("hwayang");
    setCloseHour(22);
    setStaff(1);
    setIs5Plus(false);
    setMinN(3);
    setMenuKey("kimchi");
    setMoodKey("soup");
    setDropKey("side20k");
    setDecided(false);
    setOpened(false);
    setShared(false);
    setMapDone(false);
    setCrowd("normal");
    setLate(false);
    setEntry("yajang");
    setFilter("all");
    setSelectedStoreId("me");
    setWishCount(23);
    setWishedIds([]);
    setQrCount(0);
    setQrDoneStoreId(null);
    setRelayTargetId(null);
    setMessages([]);
  }

  const kakaoRouteUrl = `https://map.kakao.com/link/to/${encodeURIComponent(
    activeStore.name
  )},${activeStore.lat},${activeStore.lng}`;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-4 flex flex-col gap-3.5">
      {/* TOP BAR */}
      <header className="p-3 rounded-2xl bg-[#121826] border border-[#26314a] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#ffb547]/15 border border-[#ffb547]/50 flex items-center justify-center text-lg">
            💡
          </div>
          <div>
            <div className="text-sm sm:text-base font-extrabold text-white">
              Alley Lights — 말하는 밤골목
            </div>
            <div className="text-xs text-[#93a0b8]">
              실제 카카오맵 SDK · 상인 Spike Map × 손님 Alley Light Corridor &amp; Relay
            </div>
          </div>
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-[#0a0e17] border border-[#26314a]">
          <button
            type="button"
            onClick={() => setMode("merchant")}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-extrabold transition ${
              mode === "merchant"
                ? "bg-[#1e3a8a] text-white"
                : "text-[#93a0b8] hover:text-white"
            }`}
          >
            🏪 낮 · 사장님 (Spike Map)
          </button>
          <button
            type="button"
            onClick={() => setMode("customer")}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-extrabold transition ${
              mode === "customer"
                ? "bg-[#ffb547] text-[#1a1203]"
                : "text-[#93a0b8] hover:text-white"
            }`}
          >
            🌙 밤 · 손님 (Corridor Map)
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          <span
            className={`px-2.5 py-1 rounded-full border ${
              lit
                ? "bg-[#ffb547]/15 border-[#ffb547]/60 text-[#ffb547]"
                : "bg-[#182032] border-[#26314a] text-[#cbd5e1]"
            }`}
          >
            {lit ? `💡 ${bestCount}곳 점등` : "골목 대기 중"}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#182032] border border-[#26314a] text-white">
            🔥 찜 {wishCount}팀
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border ${
              qrCount > 0
                ? "bg-[#34d399]/15 border-[#34d399]/60 text-[#34d399]"
                : "bg-[#182032] border-[#26314a] text-[#cbd5e1]"
            }`}
          >
            ✓ QR {qrCount}팀
          </span>
        </div>
      </header>

      {/* MAIN GRID */}
      <main className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.92fr] gap-4 items-start">
        {/* LEFT: REAL KAKAO MAP PANEL */}
        <section className="rounded-2xl bg-[#121826] border border-[#26314a] overflow-hidden flex flex-col">
          <div className="p-3.5 border-b border-[#26314a] flex flex-wrap justify-between items-center gap-2">
            <div>
              <div className="text-sm font-extrabold text-white">
                {mode === "merchant"
                  ? "서울 야간 기회 Spike Map (실제 카카오맵)"
                  : "Alley Light Corridor & Relay Map (실제 카카오맵)"}
              </div>
              <div className="text-xs text-[#93a0b8]">
                {mode === "merchant"
                  ? "건대 달빛야장(아차산로31길) ↔ 능동로13길 ↔ 화양사거리 실좌표 위 스파이크 오버레이"
                  : "원 겹치는 버블맵 대신 실제 도로 Polyline · 가로등 마커 · 1분 2차 릴레이 경로"}
              </div>
            </div>

            <div className="flex gap-1 p-1 rounded-lg bg-[#0a0e17] border border-[#26314a]">
              <button
                type="button"
                onClick={() => setZoomView("seoul")}
                className={`min-h-[30px] px-3 rounded-md text-xs font-bold ${
                  zoomView === "seoul"
                    ? "bg-[#1e3a8a] text-white"
                    : "text-[#93a0b8] hover:text-white"
                }`}
              >
                서울 전체
              </button>
              <button
                type="button"
                onClick={() => setZoomView("local")}
                className={`min-h-[30px] px-3 rounded-md text-xs font-bold ${
                  zoomView === "local"
                    ? "bg-[#ffb547] text-[#1a1203]"
                    : "text-[#93a0b8] hover:text-white"
                }`}
              >
                건대·화양동 줌인
              </button>
            </div>
          </div>

          <KakaoAlleyMap
            mode={mode}
            zoomView={zoomView}
            crowd={crowd}
            late={late}
            lit={lit}
            wishCount={wishCount}
            qrCount={qrCount}
            bestCount={bestCount}
            selectedSpike={selectedSpike}
            onSelectSpike={setSelectedSpike}
            onRequestLocalZoom={() => setZoomView("local")}
            confirmedStores={confirmed}
            filteredIds={filteredIds}
            selectedStoreId={activeStore.id}
            onSelectStore={(id) => {
              setSelectedStoreId(id);
              setZoomView("local");
            }}
            qrDoneStoreId={qrDoneStoreId}
            relayTargetId={relayTargetId}
            opened={opened}
            onRealPlacesLoaded={(places: RealPlacePin[]) =>
              setRealPlacesCount(places.length)
            }
          />

          {/* Map footer legend + Seoul spike callout */}
          <div className="px-3.5 py-2.5 bg-[#0c111c] border-t border-[#26314a] flex flex-wrap items-center justify-between gap-2 text-xs text-[#93a0b8]">
            {zoomView === "seoul" && mode === "merchant" ? (
              <div className="text-[#e2e8f0]">
                선택 상권:{" "}
                <strong className="text-[#ffb547]">
                  {selectedSpikeInfo.name}
                </strong>{" "}
                — {selectedSpikeInfo.salesLabel} ({selectedSpikeInfo.note})
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ff6b57]" />
                  야장 혼잡 수요
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ffb547]" />
                  불 켜진 골목 · 도보선
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#34d399]" />
                  영업 중 · 2차 릴레이
                </span>
                {realPlacesCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-[#93c5fd]">
                    📍 카카오 실제 음식점 {realPlacesCount}곳 연동됨
                  </span>
                )}
              </div>
            )}
            <span>Kakao Maps JS SDK · 서울 열린데이터 모킹 시드</span>
          </div>
        </section>

        {/* RIGHT: CONTEXTUAL ALLEY CONVERSATION / CUSTOMER GUIDE */}
        <aside className="rounded-2xl bg-[#121826] border border-[#26314a] overflow-hidden flex flex-col">
          {mode === "merchant" ? (
            <>
              <div className="p-3.5 border-b border-[#26314a] flex justify-between items-center">
                <div>
                  <div className="text-sm font-extrabold text-white">
                    💬 화양사거리 골목과의 대화
                  </div>
                  <div className="text-xs text-[#93a0b8]">
                    규칙 엔진 기반 1인칭 대화 · 자유 질문도 가능해요
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                    lit
                      ? "bg-[#ffb547]/15 border-[#ffb547]/60 text-[#ffb547]"
                      : "border-[#26314a] text-[#93a0b8]"
                  }`}
                >
                  {lit ? `💡 ${bestCount}곳 점등` : "대기 중"}
                </span>
              </div>

              <div className="alley-scroll p-4 flex flex-col gap-3.5 max-h-[650px] overflow-y-auto">
                {/* Chat thread */}
                <div className="p-3 rounded-2xl bg-[#182032] border border-[#26314a] flex flex-col gap-2.5">
                  <div className="p-3 rounded-2xl rounded-tl-sm bg-[#101726] border border-[#2a3856] text-xs leading-relaxed">
                    사장님, 저 <strong>화양사거리 골목</strong>이에요. 왼쪽 실제
                    카카오맵의 건대 달빛야장 스파이크 보이시죠? 이번 금요일 야간
                    유동이 <strong>1.25배</strong> 높고, 벌써{" "}
                    <strong className="text-[#ffb547]">
                      {wishCount}팀이 우리 골목 혜택을 찜
                    </strong>
                    해 뒀어요.
                  </div>

                  {messages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl text-xs leading-relaxed ${
                        m.role === "user"
                          ? "self-end bg-[#243763] border border-[#3c5899] text-white font-semibold rounded-tr-sm"
                          : "bg-[#101726] border border-[#2a3856] text-[#eef2fa] rounded-tl-sm"
                      }`}
                    >
                      <div>{m.text}</div>
                      {m.showCalc && (
                        <div className="mt-2.5 p-2.5 rounded-xl bg-[#182032] border border-[#2c3c5e] flex flex-col gap-2">
                          <div className="flex justify-between items-center">
                            <span className="text-[#cbd5e1]">평소 마감</span>
                            <div className="flex gap-1">
                              {[21, 22, 23].map((h) => (
                                <button
                                  key={h}
                                  type="button"
                                  onClick={() => setCloseHour(h)}
                                  className={`px-2 py-1 rounded-md text-xs font-bold border ${
                                    closeHour === h
                                      ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                                      : "border-[#324160] text-[#cbd5e1]"
                                  }`}
                                >
                                  밤 {h - 12}시
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-[#cbd5e1]">
                              더 쓰는 직원 (10,700원)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setStaff((v) => Math.max(0, v - 1))
                                }
                                className="w-7 h-7 rounded-md bg-[#101726] border border-[#3a4b6e] font-bold"
                              >
                                −
                              </button>
                              <strong className="min-w-[44px] text-center">
                                {staff === 0 ? "혼자" : `${staff}명`}
                              </strong>
                              <button
                                type="button"
                                onClick={() =>
                                  setStaff((v) => Math.min(3, v + 1))
                                }
                                className="w-7 h-7 rounded-md bg-[#101726] border border-[#3a4b6e] font-bold"
                              >
                                +
                              </button>
                            </div>
                          </div>
                          <label className="flex items-center gap-2 text-[#cbd5e1] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={is5Plus}
                              onChange={() => setIs5Plus((v) => !v)}
                              className="accent-[#ffb547]"
                            />
                            상시 5인 이상 사업장 (밤 10시 이후 1.5배 반영)
                          </label>
                          <div className="p-2 rounded-lg bg-[#ffb547]/15 border border-[#ffb547]/45 text-[#ffb547] font-extrabold">
                            {staff === 0
                              ? "인건비 없이 열 수 있어요!"
                              : `${formatWon(needKrw)} 넘게 팔면 흑자 → 결제 ${ticketsNeeded}건이면 돌파!`}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Quick question chips */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => askAlley("왜 이번 금요일 밤이 유리해?")}
                      className="px-2.5 py-1.5 rounded-full text-xs font-semibold border border-[#384a70] text-[#d7e2f7] hover:border-[#ffb547] hover:text-[#ffb547]"
                    >
                      왜 금요일이 유리해?
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        askAlley("직원 더 쓰고 2시간 열면 진짜 남아?", true)
                      }
                      className="px-2.5 py-1.5 rounded-full text-xs font-semibold border border-[#384a70] text-[#d7e2f7] hover:border-[#ffb547] hover:text-[#ffb547]"
                    >
                      직원 더 쓰면 남아? (손익)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        askAlley("같이 열기로 해도 손님이 어떻게 알고 와?")
                      }
                      className="px-2.5 py-1.5 rounded-full text-xs font-semibold border border-[#384a70] text-[#d7e2f7] hover:border-[#ffb547] hover:text-[#ffb547]"
                    >
                      손님이 어떻게 알고 와?
                    </button>
                  </div>

                  {/* Free-text chat input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      askAlley(chatInput);
                    }}
                    className="flex gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="골목에게 직접 물어보세요 (예: 달빛상품권 돼? 비 오면?)"
                      className="flex-1 min-h-[36px] px-3 rounded-xl bg-[#0c111c] border border-[#2a3856] text-xs text-white placeholder:text-[#64748b] focus:outline-none focus:border-[#ffb547]"
                    />
                    <button
                      type="submit"
                      disabled={chatBusy}
                      className="px-3.5 rounded-xl bg-[#2c4682] text-white text-xs font-bold hover:bg-[#3857a0] disabled:opacity-50"
                    >
                      전송
                    </button>
                  </form>
                </div>

                {/* Conditional lighting OR Confirmed Promo + Profit Gauge */}
                {!lit ? (
                  <div className="p-3.5 rounded-2xl bg-[#182032] border border-[#26314a] flex flex-col gap-2.5">
                    <div className="flex justify-between items-center">
                      <strong className="text-sm">
                        조건 걸고 카카오맵에 함께 불 켜기
                      </strong>
                      <span className="text-xs text-[#93a0b8]">
                        안 맞으면 없던 일
                      </span>
                    </div>

                    <div className="flex justify-between items-center p-2 rounded-xl bg-[#101726] border border-[#2a3856]">
                      <button
                        type="button"
                        onClick={() => {
                          setMinN((v) => Math.max(1, v - 1));
                          setDecided(false);
                        }}
                        className="w-9 h-9 rounded-lg bg-[#182032] border border-[#3a4b6e] font-bold text-lg"
                      >
                        −
                      </button>
                      <div className="text-xs">
                        <strong className="text-lg text-[#ffb547]">
                          {minN}곳
                        </strong>{" "}
                        이상 같이 열면 자정까지
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMinN((v) => Math.min(8, v + 1));
                          setDecided(false);
                        }}
                        className="w-9 h-9 rounded-lg bg-[#182032] border border-[#3a4b6e] font-bold text-lg"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex justify-between px-1">
                      {sorted.map((p, i) => (
                        <div
                          key={p.id}
                          className="flex flex-col items-center gap-1"
                        >
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold ${
                              i < bestCount
                                ? "bg-[#ffb547]/15 border-2 border-[#ffb547] text-[#ffb547]"
                                : "bg-[#101726] border-2 border-dashed border-[#556482] text-[#93a0b8]"
                            } ${p.id === "me" ? "ring-2 ring-[#60a5fa]" : ""}`}
                          >
                            {p.n}곳
                          </div>
                          <span className="text-[11px] font-bold text-[#60a5fa] h-3.5">
                            {p.id === "me" ? "나" : ""}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div
                      className={`text-xs font-bold ${
                        ok ? "text-[#34d399]" : "text-[#ff8a75]"
                      }`}
                    >
                      {ok
                        ? `✓ 사장님 포함 ${bestCount}곳 조건 충족! (1곳 빠져도 유지되는 안전선)`
                        : `✕ 모자라요. ${maxN}곳 이하로 낮추면 5곳이 함께 불을 켤 수 있어요.`}
                    </div>

                    <div className="text-xs font-bold text-[#cbd5e1] mt-1">
                      야간 대표 메뉴 한 줄 · 분위기 (1회 설정 후 자동 유지)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["kimchi", "김치전골·계란말이"],
                          ["jeyuk", "제육·두부김치"],
                          ["dak", "닭볶음탕·감자전"],
                        ] as Array<[MenuKey, string]>
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setMenuKey(k)}
                          className={`px-2.5 py-1.5 rounded-full text-xs font-bold border ${
                            menuKey === k
                              ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                              : "bg-[#101726] text-[#c7d2e8] border-[#2d3b59]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(Object.entries(MOODS) as Array<[MoodKey, string]>).map(
                        ([k, label]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setMoodKey(k)}
                            className={`px-2.5 py-1.5 rounded-full text-xs font-bold border ${
                              moodKey === k
                                ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                                : "bg-[#101726] text-[#c7d2e8] border-[#2d3b59]"
                            }`}
                          >
                            {label}
                          </button>
                        )
                      )}
                    </div>

                    <div className="text-xs font-bold text-[#cbd5e1] mt-1">
                      객단가 보장 야간 드롭 (22~24시 한정)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        Object.entries(DROPS) as Array<
                          [DropKey, { short: string; guard: string }]
                        >
                      ).map(([k, val]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setDropKey(k)}
                          className={`px-2.5 py-1.5 rounded-full text-xs font-bold border ${
                            dropKey === k
                              ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                              : "bg-[#101726] text-[#c7d2e8] border-[#2d3b59]"
                          }`}
                        >
                          {val.short}
                        </button>
                      ))}
                    </div>
                    <div className="text-xs text-[#93a0b8]">
                      ↳ {DROPS[dropKey].guard}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDecided(true);
                        setZoomView("local");
                      }}
                      className="w-full min-h-[44px] mt-1 rounded-xl bg-[#ffb547] text-[#1a1203] font-extrabold text-sm hover:brightness-105"
                    >
                      {ok
                        ? "수요일 21시 판정 실행 → 지도에 불 켜기 💡"
                        : "판정 실행 (현재 조건은 미성사 테스트)"}
                    </button>

                    {decided && !ok && (
                      <div className="p-3 rounded-xl bg-[#ff6b57]/10 border border-[#ff6b57]/45 text-xs">
                        <strong className="text-[#ff8a75]">
                          이번 주는 함께 열 가게가 모자랐어요 (미성사)
                        </strong>
                        <div className="text-[#cbd5e1] mt-1">
                          약속은 없던 일이 되어 인건비 손실이 없어요. 조건을{" "}
                          {maxN}곳 이하로 낮춰 다시 눌러 보세요.
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="p-3.5 rounded-2xl bg-[#ffb547]/10 border border-[#ffb547]/50 flex flex-col gap-2.5">
                      <div className="flex justify-between items-center">
                        <strong className="text-sm text-[#ffb547]">
                          💡 {bestCount}곳 불이 켜졌어요! (3중 자동 홍보)
                        </strong>
                        <button
                          type="button"
                          onClick={() => {
                            setDecided(false);
                            setOpened(false);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-[#364566] text-[#cbd5e1]"
                        >
                          조건 수정
                        </button>
                      </div>
                      <div className="text-xs text-[#e2e8f0] leading-relaxed">
                        ✓ 실제 카카오맵 손님 Corridor에 5곳 가로등 점등 완료<br />
                        ✓ 참여 5곳 저녁 1차 테이블 QR &apos;골목 2차 패스&apos; 활성화
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShared(true)}
                          className="flex-1 min-h-[36px] rounded-xl text-xs font-semibold border border-[#364566] bg-[#101726]"
                        >
                          {shared ? "공동 링크 복사됨 ✓" : "5곳 공동 링크 복사"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMapDone(true)}
                          className="flex-1 min-h-[36px] rounded-xl text-xs font-semibold border border-[#364566] bg-[#101726]"
                        >
                          {mapDone ? "지도 반영 확인 ✓" : "카카오맵 영업시간"}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("customer");
                          setZoomView("local");
                        }}
                        className="w-full min-h-[42px] rounded-xl bg-[#ffb547] text-[#1a1203] font-extrabold text-sm"
                      >
                        손님 카카오맵에서 켜진 불빛 체험하기 →
                      </button>
                    </div>

                    <div
                      className={`p-3.5 rounded-2xl bg-[#182032] border flex flex-col gap-2.5 ${
                        revReached ? "border-[#34d399]" : "border-[#26314a]"
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <strong className="text-sm">
                          금요일 밤 10시 · 실시간 수익 체감
                        </strong>
                        <span className="text-xs font-bold text-[#ffb547]">
                          찜 {wishCount}팀 · QR {qrCount}팀
                        </span>
                      </div>
                      {!opened ? (
                        <button
                          type="button"
                          onClick={() => setOpened(true)}
                          className="w-full min-h-[42px] rounded-xl bg-[#2c4682] text-white font-bold text-xs"
                        >
                          열었어요 (손님 지도에 &apos;지금 영업 중&apos; 점등)
                        </button>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-[#34d399]/15 border border-[#34d399]/45 text-[#34d399] text-xs font-extrabold text-center">
                          ✓ 지금 영업 중 · 손님 카카오맵에 실시간 표시 중
                        </div>
                      )}
                      <div className="h-2.5 w-full rounded-full bg-[#0c111c] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            revReached ? "bg-[#34d399]" : "bg-[#ffb547]"
                          }`}
                          style={{ width: `${revPct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-[#93a0b8]">
                        <span>
                          예상 추가 매출{" "}
                          <strong className="text-white">
                            {estRev > 0 ? `약 ${formatWon(estRev)}` : "0원"}
                          </strong>
                        </span>
                        <span>
                          손익분기 {staff === 0 ? "0원" : formatWon(needKrw)}
                        </span>
                      </div>
                      <div
                        className={`text-xs font-bold ${
                          revReached ? "text-[#34d399]" : "text-[#ffb547]"
                        }`}
                      >
                        {qrCount === 0
                          ? "손님 탭에서 [사장님 가게] QR을 찍으면 수익 게이지가 바로 올라갑니다."
                          : revReached
                            ? "🎉 손익분기 돌파! 연장 2시간이 흑자로 전환됐어요."
                            : "조금만 더 오면 손익분기를 넘겨요."}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            /* CUSTOMER PANEL */
            <>
              <div className="p-3.5 border-b border-[#26314a] flex flex-wrap justify-between items-center gap-2">
                <div>
                  <div className="text-sm font-extrabold text-white">
                    🌙 화양사거리 밤골목 가이드
                  </div>
                  <div className="text-xs text-[#93a0b8]">
                    3초 취향 → 드롭 찜 → QR 혜택 &amp; 2차 릴레이
                  </div>
                </div>
                <div className="flex gap-1 p-1 rounded-lg bg-[#0a0e17] border border-[#26314a]">
                  <button
                    type="button"
                    onClick={() => setEntry("dinner")}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                      entry === "dinner"
                        ? "bg-[#ffb547] text-[#1a1203]"
                        : "text-[#93a0b8]"
                    }`}
                  >
                    저녁 1차 QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntry("yajang")}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                      entry === "yajang"
                        ? "bg-[#ffb547] text-[#1a1203]"
                        : "text-[#93a0b8]"
                    }`}
                  >
                    야장 대기 QR
                  </button>
                </div>
              </div>

              <div className="alley-scroll p-4 flex flex-col gap-3 max-h-[650px] overflow-y-auto">
                {!lit ? (
                  <div className="p-6 rounded-2xl bg-[#182032] border border-[#26314a] text-center flex flex-col items-center gap-2">
                    <div className="text-3xl">🌙</div>
                    <strong className="text-sm">
                      아직 오늘 밤 불이 켜지지 않았어요
                    </strong>
                    <div className="text-xs text-[#93a0b8]">
                      약속이 성사된 밤에만 골목 지도가 열려 헛걸음을 막아요.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("merchant");
                        setZoomView("local");
                      }}
                      className="w-full min-h-[42px] mt-2 rounded-xl bg-[#ffb547] text-[#1a1203] font-extrabold text-sm"
                    >
                      ← 사장님 화면에서 지도에 불 켜기
                    </button>
                  </div>
                ) : (
                  <>
                    <div
                      className={`p-3 rounded-2xl text-xs leading-relaxed border ${
                        late
                          ? "bg-[#ff6b57]/10 border-[#ff6b57]/45"
                          : "bg-[#ffb547]/10 border-[#ffb547]/45"
                      }`}
                    >
                      {late ? (
                        <>
                          <strong className="text-[#ff8a75]">
                            밤 11시 30분 · 오늘은 새로 보내지 않을게요
                          </strong>
                          <div className="text-[#cbd5e1] mt-1">
                            주민 쉼 시간을 지켜요. 이미 골목에 계신 분은 자정까지
                            편히 즐기세요.
                          </div>
                        </>
                      ) : entry === "dinner" ? (
                        <>
                          <strong className="text-[#ffb547]">
                            🍽️ 식사 중이시죠? 2차는 걸어서 1분 이 골목에서!
                          </strong>
                          <div className="text-[#e2e8f0] mt-1">
                            오늘 밤 10시~자정까지 이 골목 {bestCount}곳이 함께 불을
                            켜고 야간 드롭을 열어요.
                          </div>
                        </>
                      ) : (
                        <>
                          <strong className="text-[#ffb547]">
                            🏮 야장 {crowd === "busy" ? "웨이팅 길죠?" : "옆 골목도 열렸어요!"}{" "}
                            걸어서 7분 황금 골목
                          </strong>
                          <div className="text-[#e2e8f0] mt-1">
                            능동로13길 580m만 걸어오면 화양사거리 {bestCount}곳에서
                            달빛상품권 + 야간 드롭 혜택을 받아요.
                          </div>
                        </>
                      )}
                    </div>

                    <div className="p-3 rounded-2xl bg-[#182032] border border-[#26314a] flex flex-col gap-2">
                      <div className="text-xs font-bold text-[#ffb547]">
                        3초 취향 선택 (카카오맵 마커 즉시 하이라이트)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ["all", "전체"],
                            ["soup", "🍲 국물·2차"],
                            ["beer", "🍺 호프·안주"],
                            ["quiet", "🤫 조용한 한잔"],
                            ["voucher", "🎫 달빛상품권"],
                          ] as Array<["all" | MoodKey | "voucher", string]>
                        ).map(([k, label]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setFilter(k)}
                            className={`px-2.5 py-1.5 rounded-full text-xs font-bold border ${
                              filter === k
                                ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                                : "bg-[#101726] text-[#c7d2e8] border-[#2d3b59]"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex justify-between text-xs text-[#93a0b8]">
                        <span>불 켜진 가게 {filteredStores.length}곳</span>
                        <span>지도 마커 클릭 연동</span>
                      </div>
                      {filteredStores.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setSelectedStoreId(st.id);
                            setZoomView("local");
                          }}
                          className={`w-full p-3 rounded-xl text-left flex flex-col gap-1.5 border transition ${
                            activeStore.id === st.id
                              ? "bg-[#162038] border-[#ffb547]"
                              : "bg-[#101726] border-[#2a3856] hover:border-[#ffb547]/60"
                          }`}
                        >
                          <div className="flex justify-between items-center w-full">
                            <span className="text-xs font-extrabold text-white">
                              {st.name}{" "}
                              <span className="font-normal text-[#93a0b8]">
                                · {st.cat}
                              </span>
                            </span>
                            <span className="text-xs font-bold text-[#ffb547]">
                              자정까지
                            </span>
                          </div>
                          <div className="text-xs text-[#d7e2f7]">
                            {st.menu}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {(st.id !== "me" || opened) && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#34d399] text-[#05261c] font-extrabold">
                                지금 영업 중
                              </span>
                            )}
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#ffb547]/15 text-[#ffb547] font-bold border border-[#ffb547]/40">
                              🎁 {st.drop}
                            </span>
                            {st.voucher && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full border border-[#60a5fa] text-[#93c5fd] font-bold">
                                달빛상품권
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Active store action box */}
                    <div className="p-3.5 rounded-2xl bg-[#182032] border border-[#ffb547]/60 flex flex-col gap-2.5">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="text-sm font-extrabold text-white">
                            {activeStore.name}
                          </div>
                          <div className="text-xs text-[#93a0b8]">
                            {activeStore.cat} · {MOODS[activeStore.mood]} · 남은
                            드롭{" "}
                            {Math.max(
                              1,
                              activeStore.left -
                                (wishedIds.includes(activeStore.id) ? 1 : 0)
                            )}
                            팀
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleWishStore(activeStore.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                            wishedIds.includes(activeStore.id)
                              ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                              : "border-[#364566] text-[#e2e8f0]"
                          }`}
                        >
                          {wishedIds.includes(activeStore.id)
                            ? "♥ 찜 완료 (사장님 반영)"
                            : "♡ 오늘 밤 찜하기"}
                        </button>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[#101726] text-xs leading-relaxed text-[#e2e8f0]">
                        <strong className="text-[#ffb547]">
                          22~24시 야간 드롭:
                        </strong>{" "}
                        {activeStore.drop}
                        <br />
                        <span className="text-[#93a0b8]">
                          달빛상품권:{" "}
                          {activeStore.voucher
                            ? "사용 가능 (17~24시)"
                            : "미가맹"}{" "}
                          · 개인정보 미수집
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <a
                          href={kakaoRouteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold border border-[#364566] text-white flex items-center justify-center hover:border-[#ffb547]"
                        >
                          카카오맵 길찾기 ↗
                        </a>
                        <button
                          type="button"
                          onClick={() => handleScanQr(activeStore)}
                          className="flex-1 min-h-[40px] rounded-xl text-xs font-extrabold bg-[#ffb547] text-[#1a1203]"
                        >
                          도착 · 가게 QR 찍기
                        </button>
                      </div>
                    </div>

                    {qrDoneStoreId === activeStore.id && relayStore && (
                      <div className="p-3.5 rounded-2xl bg-[#34d399]/10 border border-[#34d399]/50 flex flex-col gap-2">
                        <strong className="text-sm text-[#34d399]">
                          ✓ {activeStore.name} QR 방문 &amp; 혜택 확인 완료!
                        </strong>
                        <div className="text-xs text-[#e2e8f0]">
                          직원에게 이 화면을 보여 주세요.
                          {activeStore.id === "me" &&
                            " (사장님 수익 게이지가 즉시 올라갔어요!)"}
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#092119] border border-[#34d399]/40 text-xs leading-relaxed">
                          <strong className="text-[#34d399]">
                            ⚡ 카카오맵 2차 릴레이 경로 점등!
                          </strong>
                          <br />
                          걸어서 1분 거리{" "}
                          <strong>{relayStore.name}</strong> ({relayStore.menu}
                          )에서 <strong>{relayStore.drop}</strong> 받으며 2차
                          어떠세요?
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStoreId(relayStore.id);
                            setZoomView("local");
                          }}
                          className="w-full min-h-[40px] rounded-xl bg-[#ffb547] text-[#1a1203] text-xs font-extrabold"
                        >
                          릴레이 2차 · {relayStore.name} 보러 가기 →
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </aside>
      </main>

      {/* BOTTOM DEMO CONTROLS */}
      <footer className="p-3 rounded-2xl bg-[#121826] border border-[#26314a] flex flex-wrap justify-between items-center gap-2 text-xs text-[#93a0b8]">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-[#e2e8f0]">데모 시뮬레이션 조작</strong>
          <span>야장 혼잡도:</span>
          {(
            [
              ["calm", "여유"],
              ["normal", "보통"],
              ["busy", "붐빔"],
            ] as Array<[CrowdLevel, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setCrowd(k)}
              className={`px-2.5 py-1 rounded-lg font-bold border ${
                crowd === k
                  ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                  : "border-[#324160] text-[#d7e2f7]"
              }`}
            >
              {label}
            </button>
          ))}
          <span className="ml-1">시각:</span>
          <button
            type="button"
            onClick={() => setLate(false)}
            className={`px-2.5 py-1 rounded-lg font-bold border ${
              !late
                ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                : "border-[#324160] text-[#d7e2f7]"
            }`}
          >
            밤 9:30
          </button>
          <button
            type="button"
            onClick={() => setLate(true)}
            className={`px-2.5 py-1 rounded-lg font-bold border ${
              late
                ? "bg-[#ffb547] text-[#1a1203] border-[#ffb547]"
                : "border-[#324160] text-[#d7e2f7]"
            }`}
          >
            밤 11:30 (마감)
          </button>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="px-3 py-1 rounded-lg font-semibold border border-[#324160] text-[#d7e2f7] hover:border-[#ffb547]"
        >
          처음부터 초기화
        </button>
      </footer>
    </div>
  );
}
