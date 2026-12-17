import { S, settle } from "./state";
import { live2 } from "./talk";
import { FIRST } from "./owner";

export const ALL = [
  ["hi", "수요일 낮, 골목이 먼저 말 걸기"],
  ["ask", "수요일 낮, 조건과 비용"],
  ["fix", "수요일 밤, 함께 열기로 정해짐"],
  ["rain", "금요일 낮, 비 예보"],
  ["soon", "금요일 저녁, 함께 열기로 함"],
  ["off", "금요일 저녁, 안 열기로 함"],
  ["none", "밤, 아직 아무도 안 엶"],
  ["list", "밤, 열린 집"],
  ["turn", "만석, QR로 이어 주기"],
  ["said", "말로 찾기, 분식은 빼고"],
  ["miss", "찾는 음식이 없을 때"],
  ["way", "고른 집까지"],
  ["gone", "가는 길에 만석"],
  ["alt", "대신 갈 집 보기"],
  ["here", "도착, 혜택 받기"],
  ["dup", "같은 QR을 또 찍음"],
  ["stop", "주민 요청으로 멈춤"],
  ["end", "안내가 끝난 뒤"],
  ["sat", "토요일 낮, 어젯밤 매출 적기"],
];

export const OWN = [
  ["o-careful", "손님을 모두 받았을 때"],
  ["o-warn", "두 번 비용을 못 채웠을 때"],
  ["o-hold", "기록이 없을 때"],
  ["o-terms", "우리 가게 조건 바꾸기"],
  ["o-wait", "약속한 뒤"],
  ["o-look", "저장하기 전 미리 보기"],
  ["o-skip", "이번 주는 쉬기"],
  ["o-ban", "두 번 약속을 못 지켰을 때"],
  ["o-no", "함께 열지 못함"],
  ["o-outq", "못 열게 됐을 때"],
  ["o-out", "쉬기로 한 뒤"],
  ["o-full", "만석"],
  ["o-sold", "재료가 떨어짐"],
  ["o-late", "만석 30분 뒤"],
  ["o-cut", "인터넷이 끊김"],
  ["o-clash", "다른 휴대폰이 먼저 누름"],
  ["o-shutq", "일찍 닫을지 확인"],
  ["o-shut", "일찍 닫음"],
  ["o-closed", "주문 마감 뒤 닫음"],
  ["o-good", "매출, 비용을 채움"],
  ["o-half", "매출, 아직 모름"],
  ["o-bad", "매출, 비용에 못 미침"],
  ["o-later", "매출을 나중에 적기"],
];

export const SET = {
  hi: { at: "ask", o: "hi", n: 4 },
  "o-look": { at: "ask", o: "look" },
  "o-ban": { at: "ask", o: "ban" },
  "o-clash": { at: "list", clash: true },
  "o-shutq": { at: "list", o: "shutq" },
  said: {
    at: "list",
    heard: "술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야",
    like: ["따뜻한 국물", "해장"],
    no: ["분식"],
  },
  alt: {
    at: "list",
    alt: true,
    full: true,
    mid: true,
    no: ["분식"],
    like: ["따뜻한 국물", "해장"],
    heard: "따뜻한 국물, 분식은 별로",
  },
  dup: { at: "here", dup: true, took: "done" },
  stop: { at: "list", stop: true },
  talk: { at: "ask", n: 4 },
  fix: {},
  rain: {},
  "o-careful": { at: "ask", o: "hi", past: "careful" },
  "o-warn": { at: "ask", o: "hi", past: "warn" },
  "o-hold": { at: "ask", o: "hi", past: "hold" },
  "o-terms": { at: "ask", o: "terms" },
  "o-wait": { at: "ask", o: "wait" },
  "o-skip": { at: "ask", o: "skip", rest: true },
  "o-no": { at: "fix", n: 4 },
  "o-outq": { at: "none", o: "outq" },
  "o-out": { at: "soon", out: true },
  "o-full": { at: "list", full: true, away: 1 },
  "o-sold": { at: "list", full: true, why: "sold" },
  "o-late": { at: "list", full: true, late: true, away: 2 },
  "o-cut": { at: "list", pend: "full" },
  "o-shut": { at: "list", full: true, why: "shut" },
  "o-closed": { at: "end", shut: true, away: 2 },
  "o-good": { at: "sat", got: 3, away: 2 },
  "o-half": { at: "sat", got: 2, away: 2 },
  "o-bad": { at: "sat", got: 1, away: 2 },
  "o-later": { at: "sat", got: -1, away: 2 },
  ask: { n: 4 },
  soon: {},
  off: {},
  none: {},
  list: {},
  miss: { at: "list", food: "한식", full: true },
  way: { shop: "noodle" },
  gone: { at: "way", shop: "korean", full: true, going: "korean", mid: true },
  turn: { at: "list", from: "korean", full: true, qr: true },
  here: { shop: "noodle" },
  end: {},
  sat: {},
};

export const jump = (k) => ({
  at: k,
  food: "아무거나",
  from: "yajang",
  shop: "noodle",
  full: false,
  dying: false,
  going: "",
  ans: "",
  said: false,
  came: 0,
  mid: false,
  qr: false,
  past: "invite",
  prev: 4,
  o: "",
  n: 3,
  last: 1410,
  staff: 1,
  close: 22,
  five: false,
  rest: false,
  out: false,
  why: "full",
  away: 0,
  late: false,
  shut: false,
  got: null,
  pend: "",
  tried: false,
  perk: 1,
  crowd: true,
  stop: false,
  like: [],
  no: [],
  heard: "",
  tell: "",
  alt: false,
  deny: false,
  back: false,
  miss: 0,
  missed: 2,
  took: "",
  dup: false,
  src: true,
  clash: false,
  ...SET[k],
});

export const STEPS = [
  ["hi", "첫마디"],
  ["ask", "조건과 비용"],
  ["fix", "함께 열지 결정"],
  ["soon", "저녁"],
  ["none", "문 열기 전"],
  ["list", "손님 받는 중"],
  ["turn", "만석, QR 안내"],
  ["way", "고른 집까지"],
  ["gone", "가는 길에 만석"],
  ["here", "도착"],
  ["end", "안내 끝"],
  ["sat", "어젯밤 매출"],
];

export const cur = () =>
  S.stop && live2()
    ? "stop"
    : S.alt && S.at === "list"
      ? "alt"
      : S.dup && S.at === "here"
        ? "dup"
        : S.heard && S.at === "list"
          ? "said"
          : S.at === "ask" && S.o === "hi"
            ? "hi"
            : S.at === "list" && S.full && S.qr
              ? "turn"
              : S.at === "list" && S.food === "한식" && S.full
                ? "miss"
                : S.at === "way" && S.shop === "korean" && S.full
                  ? "gone"
                  : S.at;

export function hint() {
  if (S.stop && live2())
    return "주민 요청이 들어오면 길 찾기까지 바로 멈춰요. 위의 “안내 멈춤”을 다시 누르면 돌아와요.";
  if (S.clash) return "두 휴대폰에서 같이 누르면 먼저 누른 쪽을 따르고, 나중 쪽에 지금 상태를 보여 줘요.";
  if (S.o === "shutq") return "닫기 전에 한 번 더 여쭤요.";
  if (S.o === "look") return "아직 저장 전이라 점선이에요. “저장할게요”를 누르면 약속이 돼요.";
  if (S.pend)
    return S.cut
      ? "위의 “인터넷 끊김”을 다시 누르면 연결돼요. 그다음 “다시 보내기”를 눌러 보세요."
      : "사장님 화면에서 “다시 보내기”를 눌러 보세요.";
  if (S.out) return "손님 화면에서 한식집이 빠졌어요.";
  if (S.o === "outq") return "사장님 화면에서 골라 보세요.";
  if (S.at === "ask")
    return S.o === "hi"
      ? `골목이 먼저 말을 걸었어요. 사장님 화면에서 “${FIRST[S.past]()[2]}”를 눌러 보세요.`
      : S.o === "wait" || S.o === "skip"
        ? "위에서 “함께 열지 결정”을 눌러 보세요."
        : S.n > 3
          ? "조건을 3집으로 낮춰 보세요. 오른쪽 위 “묻기”에 말로 물어봐도 돼요."
          : "사장님 화면에서 “3집 이상이면 열게요”를 눌러 보세요.";
  if (S.at === "fix")
    return settle()
      ? "사장님 화면에서 “네, 알겠어요”를 눌러 보세요."
      : S.rest
        ? "한식집이 쉬면 나머지 세 집의 조건도 맞지 않아요."
        : "조건이 4집 이상이면 다섯 집이 모여야 해서 정해지지 않아요.";
  if (S.at === "rain") return "사장님 화면에서 골라 보세요.";
  if (S.late) return "사장님 화면에서 아직 만석인지 골라 보세요.";
  if (S.at === "none") return "사장님 화면에서 “열었어요”를 눌러 보세요.";
  if (S.at === "list" && S.alt) return "국수집을 골라 길 찾기로 이어 보세요.";
  if (S.at === "list")
    return S.full
      ? S.qr
        ? S.from === "korean"
          ? "손님이 QR을 찍었어요. 손님 화면에서 갈 집을 골라 보세요."
          : "사장님 화면의 QR을 눌러 보세요. 손님이 찍은 것과 같아요."
        : S.food === "한식"
          ? "대신 켜진 국수집을 눌러 보세요."
          : S.why === "shut"
            ? "한식집이 일찍 닫아 손님 화면에서 빠졌어요."
            : "한식집 간판이 꺼졌어요. “손님에게 QR 보여 주기”를 눌러 보세요."
      : S.alt
        ? "국수집을 골라 길 찾기로 이어 보세요."
        : S.heard
          ? "한식집을 고른 다음, 사장님 화면에서 “만석이에요”를 눌러 보세요."
          : "손님 화면에 먹고 싶은 것을 적거나, 사장님 화면에서 “만석이에요”를 눌러 보세요.";
  if (S.at === "way")
    return S.shop === "korean" && S.full
      ? "골목이 다른 집을 한 번만 권해요. “국수집 보기”를 눌러 보세요."
      : S.going
        ? S.shop === "korean"
          ? "사장님 화면에서 “만석이에요”를 누르거나, 가운데 QR을 눌러 도착해 보세요."
          : "가운데 QR을 눌러 도착해 보세요."
        : "손님 화면에서 “길 찾기”를 눌러 보세요.";
  if (S.at === "here")
    return S.dup
      ? "같은 휴대폰이 다시 찍으면 도착을 더 세지 않아요."
      : "한 팀이 이어졌어요. 가운데 QR을 한 번 더 눌러 보세요. 기록은 “상인회 화면”에서 볼 수 있어요.";
  if (S.at === "sat")
    return S.got === null
      ? "사장님 화면에서 금액을 골라 보세요."
      : "한 주가 끝났어요. “다음 금요일 정하기”를 누르면 다음 주가 시작돼요.";
  return "위에서 다음 때를 눌러 보세요.";
}
