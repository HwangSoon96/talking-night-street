import {
  INTENT,
  NUM,
  PERKS,
  RANGES,
  S,
  SHOP,
  WORD,
  bills,
  cost,
  hm,
  josa,
  now,
  say,
  settle,
  until,
  won,
} from "./state";
import { pic, win } from "./icons";
import { ALLEY, gate, live2, staffT } from "./talk";
import { bt, chev, dock, gift } from "./parts";
import { qr } from "./qr";
import { TIME } from "./guest";
import { art, pal } from "./color";
import { AIR, clk, lamp, num, run, sb } from "./motion";

export const lane = (all) =>
  `<ul class="lane">${Object.entries(SHOP)
    .map(([k, s]) => {
      const x = all || S.at === "none" || ((S.full || S.out) && k === "korean");
      return `<li class="${x ? "" : "on"} ${k === "korean" ? "me" : ""}">${pic(s.f)}${s.n}<small>${S.out && k === "korean" ? "쉬어요" : x ? "꺼짐" : "켜짐"}</small></li>`;
    })
    .join("")}</ul>`;

export const others = () => Object.keys(SHOP).filter((k) => k !== "korean" && now() <= SHOP[k].last).length;

const step = (a, label, v, lo, hi) =>
  `<div class="step" role="group" aria-label="${label}"><button type="button" data-a="${a}less" aria-label="${label} 하나 빼기" ${v <= lo ? "disabled" : ""}>−</button><span>${a === "n" ? `${v}집 이상` : `돌려보낸 손님 ${v}팀`}</span><button type="button" data-a="${a}more" aria-label="${label} 하나 더하기" ${v >= hi ? "disabled" : ""}>+</button></div>`;

const seg = (t, k, o) =>
  `<div class="seg"><h3>${t}</h3><div role="group" aria-label="${t}" style="grid-template-columns:repeat(${o.length},1fr)">${o.map(([v, l]) => `<button type="button" data-set="${k}" data-v="${v}" aria-pressed="${+S[k] === v}">${l}</button>`).join("")}</div></div>`;

const board = (c, line, word, foot) =>
  `<div class="board gl ${c}"><span class="who">${win("korean", c !== "on")}한식집</span><span>${line}</span>${word}${foot}</div>`;

const T = (w) => `<b class="n t">${w}</b>`;

const hours = () => 24 - S.close;

export const FIRST = {
  invite: () => [
    `지난 금요일 밤에<br>${S.prev}팀을 돌려보내셨어요`,
    "이번 금요일, 지난번과 같은<br>조건으로 계산해 볼까요?",
    "네, 계산해 주세요",
  ],
  careful: () => [
    "지난번에는 손님을<br>모두 받으셨어요",
    "더 여실지는 신중히 정해 주세요.<br>비용부터 계산해 볼까요?",
    "네, 계산해 주세요",
  ],
  warn: () => [
    "지난 두 번은 비용을<br>채우지 못하셨어요",
    "직원 수를 바꿔서<br>다시 계산해 볼까요?",
    "직원 수 바꿔 보기",
  ],
  hold: () => [
    "권해 드릴 만한<br>기록이 아직 없어요",
    INTENT ? "의향과 비용만<br>먼저 보여 드릴까요?" : "비용만 먼저<br>보여 드릴까요?",
    "네, 보여 주세요",
  ],
};

export const spoken = (t, from = 0) => {
  let n = from;
  return t
    .split(/(<br>| )/)
    .map((w) => (w === "<br>" || w === " " || !w ? w : `<span class="wd" style="--w:${n++}">${w}</span>`))
    .join("");
};

export const words = (t) => t.split(/<br>| /).length;

const OV = {
  ask: () => {
    const c = cost(),
      soft = S.past === "warn" || S.past === "hold";
    if (S.o === "hi") {
      const [t, u, yes] = FIRST[S.past](),
        n = words(t);
      return {
        mk: `<span class="mk">${ALLEY}</span>`,
        t: spoken(t),
        s: spoken(u, n + 2),
        b: `<details class="why gl"><summary>왜 이번 금요일이에요?${chev}</summary><dl><div><dt>금요일 밤 지하철 승차</dt><dd>평소의 1.25배</dd></div>${S.past === "invite" ? `<div><dt>적어 두신 돌려보낸 손님</dt><dd>${S.prev}팀</dd></div>` : ""}${S.missed ? `<div><dt>골목에서 한식을 못 찾은 손님</dt><dd>${S.missed}팀</dd></div>` : ""}</dl><p>화양동, 밤 9시부터 자정까지예요. 우리 골목에 오실지는 따로 봐야 해요.<br>서울 열린데이터, 11월 29일까지 8주</p></details>`,
        d: `<div class="two w">${bt("skip", "쉴게요")}${bt("calc", yes, 1)}</div>`,
      };
    }
    if (S.o === "terms")
      return {
        t: "우리 가게 조건",
        s: c ? `이대로면 ${won(c)}을 더 팔아야 해요.` : "추가 인건비가 들지 않아요.",
        b: `<div class="card gl">${seg("마지막 주문", "last", [
          [1380, "11시"],
          [1410, "11시 30분"],
          [1420, "11시 40분"],
        ])}${seg("더 일할 직원", "staff", [
          [0, "없음"],
          [1, "1명"],
          [2, "2명"],
          [3, "3명"],
        ])}${seg("그 밤에 드릴 혜택 (안 드려도 돼요)", "perk", [
          [0, "없음"],
          [1, "음료 1잔"],
          [2, "계란찜"],
        ])}${seg("평소 닫는 시각", "close", [
          [21, "9시"],
          [22, "10시"],
          [23, "11시"],
        ])}${seg("직원이 모두 5명 이상인가요?", "five", [
          [0, "아니요"],
          [1, "네"],
        ])}</div><p class="small">시급 10,700원, 재료비 40.7%로 계산했어요. 혜택에 드는 돈, 임대료, 공과금, 카드 수수료는 빠져 있어요.</p>`,
        d: bt("termsok", "이대로 할게요", 1),
      };
    if (S.o === "ban")
      return {
        t: "이번 주는 함께 열기에<br>넣지 않았어요",
        b: `<div class="card gl"><b>약속한 밤에 두 번 열지 못하셨어요</b>그래서 이번에는 세지 않고 정해요. 다른 집에는 까닭을 알리지 않아요. 평소처럼 여시는 것은 괜찮아요.</div>`,
      };
    if (S.o === "dropq")
      return {
        t: "약속을<br>거두시나요?",
        b: `<div class="card gl"><b>이번 금요일에는 함께 열지 않게 돼요</b>수요일 밤 9시 전에는 다시 약속하실 수 있어요.</div>`,
        d: `<div class="two">${bt("skip", "네, 거둘게요")}${bt("keep", "아니요")}</div>`,
      };
    if (S.o === "look")
      return {
        t: "이렇게<br>저장할까요?",
        s: "아직 저장하지 않았어요.",
        b: `<div class="facts gl draft"><span class="mark">미리 보기</span>${[["여는 조건", S.n + "집 이상"], ["마지막 주문", "밤 " + hm(S.last)], ["더 일할 직원", staffT(S.staff)], ["그 밤 혜택", PERKS[S.perk] || "없음"], ...(c ? [["더 팔아야 할 금액", won(c)]] : [])].map(([a, b]) => `<div>${a}<b>${b}</b></div>`).join("")}</div><h3 class="h2">손님에게 보일 모습</h3><div class="signs gl draft"><div class="sg">${win("korean", 1)}<span class="m"><b>한식집${gift}</b>${PERKS[S.perk] || SHOP.korean.tags[0]}</span><span class="r"><b>${until(S.last)}</b></span></div></div>`,
        d: `<div class="two w">${bt("edit", "고치기")}${bt("save", "저장할게요", 1)}</div>`,
      };
    if (S.o === "wait")
      return {
        t: "저장했어요.<br>수요일 밤 9시에 알려 드릴게요",
        s: "지금은 하실 일이 없어요.",
        b:
          board(
            "kept",
            "사장님의 약속",
            T(S.n + "집 이상"),
            `<strong>함께 열면 ${hm(S.last)}까지 주문받고${S.perk ? `<br>${josa(PERKS[S.perk], "을", "를")} 드려요` : " 자정에 닫아요"}</strong>`,
          ) + `<p class="small">다른 가게의 조건은 서로 보이지 않아요.</p>`,
        d: `<div class="two">${bt("dropq", "약속 거두기")}${bt("edit", "조건 바꾸기")}</div>`,
      };
    if (S.o === "skip")
      return {
        t: "이번 주는<br>쉬어 가요",
        b: `<div class="card gl"><b>금요일은 평소처럼 닫으세요</b>밤 ${S.close - 12}시에 닫으시면 돼요. 다음 주에 다시 여쭐게요.</div>`,
        d: bt("edit", "다시 생각해 볼게요"),
      };
    return {
      t:
        S.past === "hold"
          ? INTENT
            ? "의향과 비용이에요"
            : "함께 여는 비용이에요"
          : "지난번 조건으로<br>계산했어요",
      s: "바꾸실 것만 고쳐 주세요.",
      b: `<div class="board gl ask"><span style="margin-top:auto">${c ? hours() + "시간 더 열면 이만큼 더 파셔야 해요" : "더 여는 비용"}</span><b class="n t r">${won(c)}</b><strong>${c ? `한식 한 번 결제가 6만 7천 원쯤이니<br>${bills(c)}건이 더 있으면 채워요` : "추가 인건비가 들지 않아요"}</strong>${INTENT ? `<span>2차로 가겠다는 의향 ${S.said ? 30 : 29}팀</span>` : ""}</div><button type="button" class="sg gl row1" data-a="terms"><span class="m">마지막 주문 ${hm(S.last)}, 직원 ${S.staff ? S.staff + "명" : "없음"}<br>${S.perk ? PERKS[S.perk] + " 드리기" : "혜택 없음"}</span>${chev}</button>`,
      d: `<p>몇 집이 함께 열면 여실까요?</p>${step("n", "함께 열 집", S.n, 2, 4)}<p class="q"><span>한 집이 빠질 때를 대비해<br></span>${S.n + 1}집이 모이면 정해져요.</p><div class="two w">${bt("skip", "쉴게요")}${bt("pledge", S.n + "집 이상이면 열게요", !soft)}</div>`,
    };
  },
  fix: () =>
    !settle()
      ? {
          t: "이번 금요일은<br>평소대로 닫으세요",
          b: `<div class="card gl"><b>${S.rest ? "이번 주는 쉬기로 하셨어요" : "함께 열 가게가 모자랐어요"}</b>${S.rest ? "다음 주에 다시 여쭐게요." : `사장님의 약속은 ${S.n}집 이상이었어요. 약속은 없던 일이 됐어요.`}</div>`,
          d: bt("toask", "다음 금요일 정하기"),
        }
      : S.o === "ok"
        ? {
            t: "금요일 저녁에<br>다시 알려 드릴게요",
            s: "그때까지 하실 일은 없어요.",
            b: `<div class="card gl"><b>마지막 주문은 ${hm(S.last)}이에요</b>그때까지 주문을 받으시면 돼요.</div>${lane(1)}`,
            d: bt("askout", "저는 못 열게 됐어요"),
          }
        : {
            t: "금요일 밤 네 집이<br>함께 열어요",
            s: `사장님의 약속, ${S.n}집 이상이 지켜졌어요.`,
            b: `<div class="facts gl" style="margin-top:18px">${["korean", "noodle", "cafe", "snack"].map((k) => `<div>${win(k, 1)}${k === "korean" ? "우리 가게" : SHOP[k].n}<b>${until(SHOP[k].last)}</b></div>`).join("")}</div><p class="small">한 집이 못 열어도 세 집이 남아요.</p>`,
            d: bt("okday", "네, 알겠어요", 1) + bt("askout", "저는 못 열게 됐어요"),
          },
  rain: () => ({
    t: "오늘 밤 비 예보가 있어요.<br>그래도 여실까요?",
    b: `<div class="card gl"><b>편한 쪽으로 정해 주세요</b>손님이 줄지는 저희도 몰라요. 오후 5시까지 답이 없으면 약속대로 여는 것으로 볼게요.</div>${lane(1)}`,
    d: `<div class="two">${bt("rainno", "오늘은 쉴게요")}${bt("rainyes", "네, 열게요")}</div>`,
  }),
  soon: () => ({
    t: "오늘 밤 네 집이<br>함께 열어요",
    s: `우리 집 마지막 주문은 ${hm(S.last)}이에요.`,
    b: `<div class="card gl"><b>문을 열면 눌러 주세요</b>누르셔야 손님 화면에 우리 간판이 켜져요.</div>${lane(1)}`,
    d: bt("askout", "오늘은 못 열어요"),
  }),
  off: () => ({
    t: "오늘은 평소대로<br>닫으시면 돼요",
    b: `<div class="card gl"><b>${S.rest ? "이번 주는 쉬기로 하셨어요" : "가게 수가 모자랐어요"}</b>손님에게도 안내하지 않았어요. 다음 주에 다시 여쭐게요.</div>`,
  }),
  none: () => ({
    t: "문을 여셨나요?",
    b: board("offs", "우리 간판", T("꺼짐"), "<strong>손님에게 보이지 않아요</strong>") + lane(),
    d: bt("opened", "열었어요", 1) + bt("askout", "오늘은 못 열어요"),
  }),
  end: () =>
    S.shut
      ? {
          t: "오늘도 고생<br>많으셨어요",
          b: `<div class="card gl"><b>결과는 내일 낮에 봐요</b>${S.away ? `돌려보낸 손님 ${S.away}팀을 적어 두었어요.` : "지금 적으실 것은 없어요."}</div>`,
          d: bt("unshut", "아직 안 닫았어요"),
        }
      : {
          t: "마지막 주문이 지나<br>간판을 껐어요",
          s: "새로 오는 안내 손님은 없어요.",
          b: board("offs", "우리 간판", T("주문 마감"), step("a", "돌려보낸 손님", S.away, 0, 99)) + lane(1),
          d: bt("closed", "닫았어요", 1),
        },
  sat: () => {
    const c = cost(),
      g = S.got;
    if (g === null)
      return {
        t: `어젯밤 ${S.close - 12}시 이후에<br>얼마나 파셨어요?`,
        s: "사장님만 볼 수 있어요.",
        b: `<ul class="signs gl">${RANGES.map(([n], i) => `<li><button type="button" class="sg pickr" data-got="${i}"><span class="m">${n}</span>${chev}</button></li>`).join("")}</ul>`,
        d: bt("later", "나중에 적을게요"),
      };
    const rows = `<div class="facts gl" style="margin-top:12px">${[
      ["우리 가게로 길 찾기", "7팀"],
      ["우리 가게에 도착", "4팀"],
      ["돌려보낸 손님", S.away + "팀"],
      ["골목에서 한식을 못 찾은 손님", S.miss + "팀"],
    ]
      .map(([a, b]) => `<div>${a}<b>${b}</b></div>`)
      .join("")}</div>`;
    if (g < 0)
      return {
        t: "금액은 나중에<br>적으셔도 돼요",
        s: "골목을 보고 온 손님이에요.",
        b: rows,
        d: bt("toask", "다음 금요일 정하기", 1) + bt("again", "금액 적기"),
      };
    const [n, lo, hi] = RANGES[g],
      t = !c
        ? "추가 인건비가<br>들지 않은 밤이에요"
        : lo >= c
          ? "어젯밤 더 연 시간은<br>손해가 아니에요"
          : hi < c
            ? "더 연 비용에는<br>못 미쳤어요"
            : "비용을 채웠는지는<br>아직 알 수 없어요",
      f = (v) => Math.min(100, v / 1500).toFixed(1) + "%";
    return {
      t,
      s: "이 내용은 사장님만 볼 수 있어요.",
      b:
        `<div class="board gl"><span style="margin-top:auto">사장님이 적어 주신 금액</span><b class="n t r">${n}</b>${c ? `<div class="amt" aria-hidden="true" style="--a:${f(lo)};--b:${f(hi)};--c:${f(c)}"><i></i></div><div class="ends" aria-hidden="true"><span>0원</span><span>15만 원</span></div>` : ""}<strong>${c ? `재료비와 인건비는 ${won(c)}이었어요` : "직원을 더 쓰지 않으셨어요"}</strong></div>` +
        rows,
      d: `<div class="two w">${bt("again", "고치기")}${bt("toask", "다음 금요일 정하기", 1)}</div>`,
    };
  },
};

const offNight = () =>
  S.qr
    ? {
        t: `이 골목에 ${NUM[others()]} 집이<br>더 열려 있어요`,
        b: `<div class="qrbox">${qr("korean", "한식집 안내 QR 찍기")}</div><p class="sub" style="text-align:center">휴대폰 카메라로 찍어 주세요.</p><ul class="lane three">${Object.entries(
          SHOP,
        )
          .filter(([k]) => k !== "korean")
          .map(([k, s]) => `<li class="on">${pic(s.f)}${s.n}</li>`)
          .join("")}</ul>`,
        d: bt("hideqr", "닫기"),
      }
    : {
        t: S.late ? "아직 만석인가요?" : S.why === "shut" ? "오늘도 고생<br>많으셨어요" : "간판을 껐어요",
        s: S.late
          ? "30분 전에 만석을 누르셨어요."
          : S.why === "shut"
            ? "결과는 내일 낮에 봐요."
            : "돌아가시는 손님께 QR을 보여 주세요.",
        b: board("offs", "우리 간판", T(WORD[S.why]), step("a", "돌려보낸 손님", S.away, 0, 99)) + lane(),
        d: S.late
          ? bt("still", "네, 아직 만석이에요") + bt("reopen", "다시 손님 받기")
          : (S.why === "shut" ? "" : bt("showqr", "손님에게 QR 보여 주기", 1)) +
            bt("reopen", "다시 손님 받기"),
      };

export function owner() {
  const [t] = TIME[S.at] || ["night"],
    p = pal("sky", t, S.w),
    n = 2 + (S.going === "korean" ? 1 : 0),
    day = S.at === "fix" ? "금요일은" : "오늘은";
  const v =
    S.o === "outq"
      ? {
          t: S.at === "fix" ? "금요일에<br>못 여시나요?" : "오늘 못 여시나요?",
          b: `<div class="card gl"><b>나머지 세 집은 그대로 열어요</b>한 집이 빠져도 약속이 지켜지도록 정했어요.</div>${lane(1)}`,
          d: `<div class="two">${bt("outyes", "네, 못 열어요")}${bt("outno", "아니요, 열게요")}</div>`,
        }
      : S.o === "shutq"
        ? {
            t: "오늘은 그만<br>받으시나요?",
            b: `<div class="card gl"><b>손님 화면에서 우리 간판이 꺼져요</b>지금 계신 손님은 그대로 받으시면 돼요.</div>${lane()}`,
            d: `<div class="two">${bt("shut", "네, 닫을게요")}${bt("outno", "아니요")}</div>`,
          }
        : S.stop && live2() && !S.full
          ? {
              t: "새 손님 안내를<br>멈췄어요",
              s: "이웃 주민의 요청이 있었어요.",
              b: `<div class="card gl"><b>사장님이 하실 일은 없어요</b>지금 계신 손님은 그대로 받으시면 돼요. 이미 출발한 손님이 올 수는 있어요.</div>${lane()}`,
              d: bt("shutq", "오늘은 그만 받을게요"),
            }
          : S.out
            ? {
                t: `${day} 쉬세요`,
                b: `<div class="card gl"><b>나머지 세 집에 알렸어요</b>세 집은 그대로 열어요. 손님 화면에는 우리 가게가 나오지 않아요.</div>${lane(1)}`,
                d: bt("back2", "다시 열 수 있게 됐어요"),
              }
            : OV[S.at]
              ? OV[S.at]()
              : S.full
                ? offNight()
                : {
                    t: "손님 받는 중",
                    b:
                      board(
                        "on",
                        "마지막 주문까지",
                        num("left", SHOP.korean.last - clk(), "분"),
                        `${run()}<strong>${S.came ? "방금 한 팀이 도착했어요" : n + "팀이 오고 있어요"}</strong>`,
                      ) +
                      lane() +
                      `<button type="button" class="quiet" data-a="shutq">오늘은 일찍 닫을게요</button>`,
                    d: `<div class="two">${bt("full", "만석이에요", 1)}${bt("sold", "재료 떨어졌어요")}</div>`,
                  };
  const d = S.pend
    ? `<p>${S.tried ? "인터넷이 아직 안 돼요.<br>손님 화면은 그대로예요." : "인터넷이 끊겨 손님에게<br>아직 전해지지 않았어요."}</p>${bt("retry", "다시 보내기", 1)}`
    : S.clash
      ? `<p>다른 휴대폰에서 먼저<br>“만석이에요”를 눌렀어요.</p>${bt("reload", "지금 상태 보기", 1)}`
      : v.d;
  return `<div class="ph ${p.lt ? "lt" : ""}" style="${p.css}">${AIR}${sb()}<div class="top"><span class="w">${art(t, S.w)}</span>${say[S.w]}${t === "night" ? lamp() : ""}</div><div class="body fill" tabindex="-1">${v.mk || ""}<h2 class="ttl">${v.t}</h2>${v.s ? `<p class="sub">${v.s}</p>` : ""}${v.b}</div>${dock(d)}${gate}</div>`;
}
