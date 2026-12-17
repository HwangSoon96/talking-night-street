"use client";

import { useEffect } from "react";
import "./office.css";

export default function OfficeScreen() {
  useEffect(() => {
    import("./index").then(({ startOffice }) => startOffice());
  }, []);

  return (
    <>
      <div className="page">
        <header className="bar">
          <p className="org">
            화양사거리 상인회<span>말하는 밤골목, 함께 연 밤의 기록</span>
          </p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 화면마다 전역 CSS와 상태가 달라 페이지를 새로 불러온다 */}
          <a className="home noprint" href="/">
            사장님과 손님 화면
          </a>
          <div className="tabs noprint" role="group" aria-label="볼 때 고르기" id="tabs" />
        </header>
        <main id="main" />
      </div>
      <p className="sr" role="status" id="live" />
    </>
  );
}
