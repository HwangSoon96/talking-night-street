import { live } from "./live";

export const TODO = {
  more: "한식 손님을 또 놓치는지 다음 밤에도 보기",
  late: "밤 11시 40분 뒤에도 주문받을 가게 찾기",
  recruit: "한식 가게 한 곳 더 모집하기",
  thank: "약속을 지킨 가게에 다음 밤도 함께할지 묻기",
  qr: "길을 찾고 도착 기록이 없는 손님이 많은 까닭 확인하기",
  quiet: "이웃 주민이 불편했던 때와 자리를 듣고 안내 길 바꾸기",
  again: "다음 금요일에 열 수 있는 조건을 다시 물어보기",
};

export const add = (k) =>
  `<button class="bt noprint" data-add="${k}" aria-pressed="${live.agenda.includes(k)}">${live.agenda.includes(k) ? "안건에 담았어요" : "회의 안건에 담기"}</button>`;

export const agendaBox = () =>
  `<section class="sec" aria-labelledby="ag"><h2 id="ag">다음 회의 안건</h2><div class="ag" id="agbox">${agendaIn()}</div></section>`;

export const agendaIn = () =>
  `<div>${live.agenda.length ? `<ol>${live.agenda.map((k) => `<li>${TODO[k]}</li>`).join("")}</ol>` : "<p>아직 담은 안건이 없어요. 위에서 회의 때 이야기할 것을 골라 담아 주세요.</p>"}</div><button class="bt p noprint" data-print>${live.agenda.length ? "안건까지 인쇄하기" : "이 기록 인쇄하기"}</button>`;
