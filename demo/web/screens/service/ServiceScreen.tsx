"use client";

import { useEffect } from "react";
import "./service.css";

const TABS = [
  { key: "owner", label: "사장님" },
  { key: "qr", label: "QR" },
  { key: "guest", label: "손님" },
];

const NOTE =
  "가게, 시각, 날씨, 혜택, 손님 기록, 혼잡도는 모두 가상입니다. 앱에서는 혼잡도를 서울 실시간 도시데이터로 채웁니다. 지도는 카카오맵이고, 길 선은 OSRM 도보 경로(629m)입니다. © OpenStreetMap contributors. 아이콘은 Phosphor Icons(MIT)입니다. QR은 실제로 찍히며, 노트북과 같은 와이파이의 휴대폰에서 손님 화면이 열립니다. 휴대폰과 이 화면의 상태는 서로 이어지지 않습니다. 손님 의향 화면은 팀이 넣을지 정하기 전의 안입니다.";

export default function ServiceScreen() {
  useEffect(() => {
    document.body.dataset.tab = "guest";
    import("./index").then(({ startService }) => startService());
  }, []);

  return (
    <>
      <section id="door" aria-labelledby="dh" hidden />
      <div className="wrap">
        <header>
          <h1>사장님과 손님, 한 번에 보기</h1>
          <div className="grp" id="panel" role="group" aria-label="날씨와 보기 방식" />
        </header>
        <nav className="steps" id="steps" aria-label="때 고르기" />
        <p className="hint" id="hint" />
        <div className="grp" id="tabs" role="group" aria-label="볼 화면">
          {TABS.map(({ key, label }) => (
            <button key={key} type="button" data-tab={key} aria-pressed={key === "guest"}>
              {label}
            </button>
          ))}
        </div>
        <div className="stage" id="stage">
          <section className="col owner">
            <h3>한식집 사장님</h3>
            <div className="pw">
              <div id="owner" />
              <div id="talk" hidden>
                <button
                  type="button"
                  className="veil"
                  tabIndex={-1}
                  aria-hidden="true"
                  data-t="close"
                />
                <div className="sheet2" role="dialog" aria-modal="true" aria-labelledby="tkt">
                  <div className="th2">
                    <span id="tki" />
                    <h2 id="tkt">골목에게 묻기</h2>
                    <button type="button" data-t="close">
                      닫기
                    </button>
                  </div>
                  <div id="log" role="log" tabIndex={-1} />
                  <div id="chips" role="group" aria-label="이런 것도 물어보세요" />
                  <form id="say2">
                    <input
                      id="sayi"
                      autoComplete="off"
                      enterKeyHint="send"
                      maxLength={120}
                      aria-label="골목에게 할 말"
                      placeholder="편하게 말씀해 주세요"
                    />
                    <button>보내기</button>
                  </form>
                </div>
              </div>
            </div>
          </section>
          <section className="col mid">
            <h3 id="standName" />
            <div id="stand" />
          </section>
          <section className="col guest">
            <h3>손님</h3>
            <div id="guest" />
          </section>
        </div>
        <section className="all">
          <h2>때마다 사장님과 손님이 보는 화면</h2>
          <ol id="all" />
          <h2 style={{ marginTop: 56 }}>사장님이 만나는 다른 상황</h2>
          <ol id="own" />
        </section>
        <p className="note">{NOTE}</p>
        <p id="live" role="status" />
      </div>
      <dialog id="dlg" />
    </>
  );
}
