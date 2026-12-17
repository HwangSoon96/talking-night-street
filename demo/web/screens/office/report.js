import {
  FOOD,
  HALF,
  KIND,
  LOG,
  PAST,
  SALES,
  SHOPS,
  SHOW_AT,
  STOP,
  TO,
  WHY,
  end,
  evs,
  kind,
  nameOf,
  onAt,
  salesText,
  saved,
  sum,
  tally,
  tonight,
} from "./record";
import { FAKE, REAL, bl, hm, pic } from "./parts";
import { night, say } from "./night";
import { guest, qr } from "./share";
import { add, agendaBox } from "./agenda";
import { live } from "./live";

const nightTable = () =>
  `<details><summary>시간표를 표로 보기</summary><table><thead><tr><th>가게</th><th>열었어요</th><th>주문이 끝난 때</th><th class="r">도착 확인</th></tr></thead><tbody>${SHOPS.map((s) => `<tr><th scope="row">${s.n}</th><td>${hm(s.open)}</td><td>${hm(end(s))} ${s.why || "마지막 주문"}</td><td class="r">${SHOPS.length < SHOW_AT ? "숨김" : tally(TO, "arrive", (e) => e.shop === s.id) + "건"}</td></tr>`).join("")}</tbody></table></details>`;

const how = () =>
  `<details><summary>이렇게 세었어요</summary><ul><li>휴대폰 한 대를 손님 한 팀으로 어림해요. 같은 휴대폰이 같은 음식을 여러 번 찾아도 하룻밤에 한 번만 세요.</li><li>놓친 손님은 고른 가게가 만석이나 마감이 됐는데 같은 음식을 파는 다른 가게가 없을 때 세요.</li><li>도착은 가게 QR을 찍은 손님이에요. 예약도 결제도 아니에요. QR을 찍지 않은 손님은 빠져요.</li><li>안내가 없어도 왔을 손님이 섞여 있어요. 이 기록만으로 손님이나 매출이 늘었다고 말할 수 없어요.</li><li>0은 세었는데 없었다는 뜻이에요. 아직 자료가 없으면 숫자 대신 “자료 없음”이라고 적어요.</li><li>함께 연 가게가 ${SHOW_AT}곳보다 적으면 가게별 도착은 숨겨요.</li><li>가게마다 쓴 비용과 매출은 그 사장님만 봐요. 매출 합계는 ${SHOW_AT}곳 이상 적었을 때만 보여 드려요.</li></ul></details>`;

function metrics() {
  const off = kind === "fail",
    n = (k) => (off ? null : tally(TO, k)),
    R = n("route"),
    A = n("arrive"),
    U = n("unmet"),
    { a } = evs(),
    alt = off || !U ? null : a ? 1 : 0,
    st = salesText(SALES),
    K = PAST.reduce((x, m) => x + m.kept, 0),
    Y = PAST.reduce((x, m) => x + m.said, 0),
    none = (w) => `<b class="na">자료 없음</b><small>${w}</small>`,
    v = (x, w) => (x === null ? none(w) : `<b>${x}건</b>`),
    no = "함께 열지 않아 세지 않았어요";
  const rows = [
    [
      "길 찾기",
      v(R, no),
      R === null
        ? "다음 금요일 조건을 다시 물어요"
        : R
          ? "야장 안내 QR은 지금 자리에 그대로 둬요"
          : "야장 안내 QR이 잘 보이는지 확인해요",
    ],
    [
      "도착",
      v(A, no),
      A === null
        ? "할 일이 없어요"
        : A < R
          ? "도착 기록이 없는 길 찾기가 있어요. 가게 QR이 눈에 띄는지 봐요"
          : A
            ? "가게 QR은 지금 자리에 그대로 둬요"
            : "가게 문 앞에 QR이 있는지 확인해요",
    ],
    [
      "못 찾은 손님",
      v(U, no),
      U ? "한식 가게를 한 곳 더 모아요" : U === 0 ? "지금 가게 구성을 그대로 이어 가요" : "할 일이 없어요",
    ],
    [
      "다른 집으로 이어진 손님",
      alt === null ? none(off ? no : "놓친 손님이 없어 셀 것이 없어요") : `<b>${U}팀 중 ${alt}팀</b>`,
      alt
        ? "만석이면 다른 집을 권하는 안내를 이어 가요"
        : alt === 0
          ? "QR 안내판을 계산대 옆에 두었는지 물어봐요"
          : "할 일이 없어요",
    ],
    [
      "지난 세 밤의 약속",
      `<b>${Y}번 중 ${K}번</b><small>열기로 하고 실제로 연 횟수</small>`,
      "못 연 가게에 까닭을 물어요. 두 번이면 다음 판정에서 빠져요",
    ],
    [
      "골목 매출 합계",
      st
        ? `<b>${st}</b><small>${SALES.shops}곳이 적은 구간을 더했어요</small>`
        : SALES
          ? `<b class="na">아직 못 보여요</b><small>${SALES.shops}곳만 적었어요. ${SHOW_AT}곳부터 보여요</small>`
          : none(no),
      st
        ? `아직 안 적은 ${SHOPS.length - SALES.shops}곳에 부탁해요`
        : SALES
          ? "매출 구간을 적어 달라고 부탁해요"
          : "할 일이 없어요",
    ],
    ["그 밤 지하철 승차", none("12월 30일에 채워져요"), "12월 30일이 지나면 다시 열어 봐요"],
  ];
  return `<section class="sec" aria-labelledby="mk"><h2 id="mk">숫자와 다음에 할 일</h2><table class="mt"><thead><tr><th>항목</th><th>어젯밤</th><th>다음에 할 일</th></tr></thead><tbody>${rows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join("")}</tbody></table></section>`;
}

const pickNight = () =>
  `<div class="kinds noprint" role="group" aria-label="볼 밤 고르기">${Object.entries(KIND)
    .filter(([k]) => k !== "demo" || saved())
    .map(([k, l]) => `<button data-kind="${k}" aria-pressed="${k === kind}">${l}</button>`)
    .join("")}</div>`;

function headline() {
  const { u, a } = evs(),
    m = tally(TO, "unmet");
  if (STOP)
    return [
      `밤 ${hm(STOP)}에 새 안내를 멈췄어요`,
      "이웃 주민의 요청이 있었어요. 이미 온 손님만 받고, 손님 화면의 길 찾기도 함께 멈췄어요.",
    ];
  if (u && a)
    return [
      `한식집이 놓친 손님을 ${nameOf(a.shop)}${a.shop === "C" ? "가" : "이"} 이어받았어요`,
      `어젯밤 약속한 네 곳이 모두 열었어요. 놓친 손님이 ${m}팀 있었고, 그 손님은 ${a.t - u.t}분 뒤 ${nameOf(a.shop)}에 도착했어요.`,
    ];
  if (u)
    return [
      `한식집이 놓친 손님이 ${m}팀 있었어요`,
      "약속한 네 곳이 모두 열었지만, 그 손님이 다른 집에 도착한 기록은 없어요.",
    ];
  if (a)
    return [
      `손님 ${tally(TO, "arrive")}팀이 ${nameOf(a.shop)}에 도착했어요`,
      "약속한 네 곳이 모두 열었고, 놓친 손님은 없었어요.",
    ];
  return [
    "도착한 손님이 없었어요",
    "약속한 네 곳은 모두 열었어요. 길을 찾은 손님은 있었지만 가게 QR을 찍은 손님은 0팀이에요.",
  ];
}

export const V = {
  plan: () =>
    say(
      "금요일 밤, 네 곳이 함께 열기로 했어요",
      "수요일 밤 9시에 네 가게의 조건이 모두 맞았어요. 이제 손님에게 알릴 차례예요.",
    ) +
    night("12월 25일 금요일 밤의 약속", "아직 불은 꺼져 있어요") +
    `<p class="sub" style="margin-top:20px">약속을 두 번 못 지켜 이번 판정에서 빠진 가게는 없어요. 상품권은 달빛상품권을 쓸 수 있는 가게예요.</p>` +
    `<section class="sec" aria-labelledby="sh"><h2 id="sh">손님에게 이 링크를 알려 주세요</h2><p>단체 채팅방, 야장 안내판, 가게 문에 쓸 수 있어요.</p><div class="share"><div class="qr">${qr(guest())}</div><div><h3>그날 밤 손님이 볼 화면</h3><code id="url">${guest()}</code><div class="acts noprint"><button class="bt p" id="copy">링크 복사하기</button><button class="bt" data-print>QR 인쇄하기</button></div><p class="sub" style="margin-top:14px">가게가 “만석”이나 “닫았어요”를 누르면 링크는 그대로 두고 안의 내용만 바뀌어요.</p></div></div></section>` +
    `<section class="sec" aria-labelledby="wy"><h2 id="wy">왜 금요일인가요</h2><div class="two"><div class="fact"><b>요일 평균의 1.25배가 타요</b><p>화양동에서 금요일 밤 9시부터 자정까지 지하철을 탄 사람이에요. 집에 가는 사람도 섞여 있어요.</p><p class="src">${REAL} 서울시 행정동별 지하철 승차, 11월 29일까지 8주</p></div><div class="fact"><b>다른 동네도 금요일은 많아요</b><p>이 동네의 특징은 토요일이에요. 토요일은 1.24배로, 비교한 99개 동 가운데 11번째로 높아요.</p><p class="src">${REAL} 같은 자료, 팀 계산</p></div></div></section>`,

  live: () =>
    say("", "") +
    night("12월 25일 금요일 밤, 진행 중", "아래에서 시각을 옮겨 볼 수 있어요") +
    `<dl class="nums"><div><dt>주문할 수 있는 가게</dt><dd id="n-on"><span></span><small>약속한 가게는 ${SHOPS.length}곳</small></dd></div><div><dt>놓친 손님</dt><dd id="n-miss"><span></span><small>찾는 음식이 없었어요</small></dd></div><div><dt>길 찾기</dt><dd id="n-route"><span></span><small>가게로 길을 찾았어요</small></dd></div><div><dt>도착</dt><dd id="n-come"><span></span><small>가게 QR로 확인했어요</small></dd></div></dl>`,

  morning: () => {
    if (kind === "fail")
      return (
        pickNight() +
        say(
          "지난 금요일은 함께 열지 않았어요",
          "가게들의 조건이 한꺼번에 맞지 않았어요. 손님에게도 안내하지 않아 헛걸음한 손님은 없어요.",
        ) +
        metrics() +
        `<div class="acts" style="margin-top:22px">${add("again")}</div><p class="sub" style="margin-top:14px">어느 가게가 어떤 조건을 걸었는지는 상인회에도 보여 드리지 않아요.</p>` +
        agendaBox() +
        how()
      );
    const r = tally(TO, "route"),
      { u, r: rt, a: ar } = evs(),
      m = tally(TO, "unmet"),
      a = u && ar ? 1 : 0,
      st = salesText(SALES),
      pk = LOG.find((e) => e.k === "pick" && e.shop === "H");
    return (
      pickNight() +
      say(...headline()) +
      night(
        "12월 25일 금요일 밤",
        kind === "demo" ? "방금 이 기기에서 누른 기록이에요" : "밤 10시부터 자정까지",
      ) +
      (STOP
        ? `<p style="margin-top:20px">이웃이 어느 때, 어느 자리에서 불편했는지 먼저 들어 주세요.</p><div class="acts" style="margin-top:10px">${add("quiet")}</div>`
        : "") +
      nightTable() +
      metrics() +
      `<section class="sec" aria-labelledby="rd"><h2 id="rd">어젯밤 기록에서 읽을 것</h2><p>하룻밤 기록이라 숫자가 작아요. 정하는 일은 여러 밤을 모아 본 뒤에 하세요.</p><ul class="rows">
 <li><div><h3>무엇을 찾다 못 찾았나요</h3><p>네모 하나가 손님 한 팀이에요</p></div><table><thead><tr><th>음식</th><th>못 찾은 까닭</th><th class="r">모두</th></tr></thead><tbody>${FOOD.map(
   (f) => {
     const n = tally(TO, "unmet", (e) => e.food === f),
       w = WHY.filter((w) => tally(TO, "unmet", (e) => e.food === f && e.why === w));
     return `<tr><th scope="row">${f}</th><td><span style="display:flex;align-items:center;gap:10px">${bl(n)}${w.join(", ") || '<span class="sub">없었어요</span>'}</span></td><td class="r">${n}건</td></tr>`;
   },
 ).join(
   "",
 )}</tbody></table><div class="use"><p>어떤 가게를 더 모을지 정할 때 봐요.</p>${add("more")}</div></li>
 ${
   u
     ? `<li><div><h3>놓친 손님은 어디로 갔나요</h3><p>가려던 가게가 더 못 받게 된 ${m}팀 중 ${a}팀이 다른 가게에 도착했어요</p></div><ol class="chain">${[
         pk && ["한식집을 골랐어요", `야장 안내 QR을 보고, ${hm(pk.t)}`],
         [
           u.why === "만석" ? "만석이 됐어요" : u.why === "마감" ? "일찍 닫았어요" : "재료가 떨어졌어요",
           hm(u.t),
         ],
         rt && [nameOf(rt.shop) + " 길 찾기", hm(rt.t)],
         ar && ["도착했어요", `${hm(ar.t)}. 결제는 몰라요`],
       ]
         .filter(Boolean)
         .map(([b, c]) => `<li><b>${b}</b>${c}</li>`)
         .join("")}</ol><div class="use"><p>어느 안내판에서 손님이 이어지는지 볼 때 써요.</p></div></li>`
     : ""
 }
 <li><div><h3>몇 시까지 먹을 수 있었나요</h3><p>주문할 수 있던 가게 수</p></div><div><table><thead><tr>${HALF.map((t) => `<th>${hm(t).replace(" 30분", " 반")}</th>`).join("")}</tr></thead><tbody><tr>${HALF.map((t) => `<td class="num"><b style="font-size:22px">${onAt(t)}곳</b></td>`).join("")}</tr></tbody></table><p style="margin-top:10px">${hm(Math.max(...SHOPS.map(end)))} 뒤에는 주문할 수 있는 곳이 없었어요.</p></div><div class="use"><p>더 늦게까지 받을 가게가 필요한지 볼 때 써요.</p>${add("late")}</div></li>
 <li><div><h3>약속을 지켰나요</h3><p>열기로 하고 실제로 연 가게</p></div><div><p style="font-size:26px;font-weight:700;letter-spacing:-.03em;line-height:1.35">${SHOPS.length}곳 중 ${SHOPS.length}곳</p><p class="sub">못 연 가게가 없어요.</p></div><div class="use"><p>다음 밤에 누구와 함께할지 정할 때 봐요.</p>${add("thank")}</div></li></ul></section>
 <section class="sec" aria-labelledby="al"><h2 id="al">골목 전체와 그 밤의 거리</h2><div class="two"><div class="fact"><b>${st || "아직 보여 드릴 수 없어요"}</b><p>${st ? `매출을 적은 ${SALES.shops}곳을 더한 구간이에요. ${SHOPS.length - SALES.shops}곳은 아직 적지 않았어요.` : `${SHOW_AT}곳 이상 적어야 합계를 보여 드려요. 지금은 ${SALES.shops}곳이에요.`}</p><p class="src">${FAKE} 사장님이 직접 적은 금액. 가게별 매출은 보여 드리지 않아요</p></div>
 <div class="fact"><b>야장은 “보통”이었어요</b><p>밤 10시 반에 “여유”에서 “보통”으로 바뀌었어요.</p><p class="src">${FAKE} 실제로는 서울시 실시간 도시데이터를 그날 밤 저장해요</p></div>
 <div class="fact"><b>지하철 승차는 12월 30일에 채워져요</b><p>서울시가 5일 지난 자료를 올려요. 그때까지는 금요일 밤이 요일 평균의 1.25배라는 점만 알 수 있어요.</p><p class="src">${REAL} 서울시 행정동별 지하철 승차, 11월 29일까지 8주</p></div>
 <div class="fact"><b>밤 매출은 4년 사이 37% 줄었어요</b><p>화양사거리 외식 가게의 밤 9시부터 자정 매출이에요. 석 달에 7억 8천만 원에서 4억 9천5백만 원이 됐어요.</p><p class="src">${REAL} 서울시 상권분석서비스 추정매출, 2022년과 2026년 2분기</p></div></div></section>` +
      agendaBox() +
      how()
    );
  },

  month: () => {
    live.MONTH = [...PAST, tonight()];
    const tot = (f) => sum((m) => m.miss[f] || 0),
      all = sum((m) => FOOD.reduce((a, f) => a + (m.miss[f] || 0), 0)),
      top = [...FOOD].sort((a, b) => tot(b) - tot(a)),
      R = sum((m) => m.route),
      A = sum((m) => m.arrive),
      K = sum((m) => m.kept),
      Y = sum((m) => m.said),
      late = Math.max(...live.MONTH.map((m) => m.on[3]));
    return (
      say(
        `${top[0]} 손님을 네 밤에 ${tot(top[0])}번 놓쳤어요`,
        `놓친 손님 ${all}건 가운데 가장 많아요. 다음 달에는 ${top[0]} 가게를 한 곳 더 모으는 것부터 이야기해 보세요.`,
      ) +
      `<section aria-labelledby="mt"><h2 id="mt">12월에 놓친 손님</h2><p class="sub">네모 하나가 한 건이에요. 금요일 네 밤을 모았어요. ${FAKE}</p><table class="mx" style="margin-top:14px;border-top:1.5px solid var(--ink)"><thead><tr><th>음식</th>${live.MONTH.map((m) => `<th>${m.d}</th>`).join("")}<th class="r">모두</th></tr></thead><tbody>${top.map((f) => `<tr><th scope="row"><span style="display:flex;align-items:center;gap:10px"><span class="ic">${pic(f)}</span>${f}</span></th>${live.MONTH.map((m) => `<td>${bl(m.miss[f] || 0) || '<span class="sub" aria-hidden="true">0</span>'}<span class="sr">${m.miss[f] || 0}건</span></td>`).join("")}<td class="r"><b style="font-size:20px">${tot(f)}건</b></td></tr>`).join("")}</tbody></table><div class="acts" style="margin-top:18px">${add("recruit")}</div></section>
 <section class="sec" aria-labelledby="mr"><h2 id="mr">네 밤을 모아 보니</h2><ul class="rows">
 <li><div><h3>길을 찾은 손님이 도착했나요</h3><p>${R}건 중 ${A}건이 도착했어요</p></div><table><thead><tr><th>날</th><th>속이 찬 네모가 도착이에요</th><th class="r">도착</th></tr></thead><tbody>${live.MONTH.map((m) => `<tr><th scope="row">${m.d}</th><td><span class="bl" style="gap:4px">${bl(m.arrive, "go")}${bl(m.route - m.arrive, "ht")}</span></td><td class="r">${m.route}건 중 ${m.arrive}건</td></tr>`).join("")}</tbody></table><div class="use"><p>${R - A}건은 도착 기록이 없어요. 안 온 것인지, QR을 못 본 것인지 가게에 물어보세요.</p>${add("qr")}</div></li>
 <li><div><h3>몇 시까지 먹을 수 있었나요</h3><p>주문할 수 있던 가게 수</p></div><table class="hr"><thead><tr><th>날</th>${HALF.map((t) => `<th class="r">${hm(t).replace(" 30분", " 반")}</th>`).join("")}</tr></thead><tbody>${live.MONTH.map((m) => `<tr><th scope="row">${m.d}</th>${m.on.map((n) => `<td class="r">${n}곳</td>`).join("")}</tr>`).join("")}</tbody></table><div class="use"><p>밤 11시 반에는 많아야 ${late}곳이었어요. 늦게 온 손님은 고를 곳이 적어요.</p>${add("late")}</div></li>
 <li><div><h3>약속을 지켰나요</h3><p>열기로 하고 실제로 연 가게</p></div><div><p style="font-size:26px;font-weight:700;letter-spacing:-.03em;line-height:1.35">${Y}번 중 ${K}번</p><p class="sub">${live.MONTH.filter(
   (m) => m.kept < m.said,
 )
   .map((m) => `${m.d}에 ${m.said - m.kept}곳이 열지 못했어요.`)
   .join(
     " ",
   )}</p></div><div class="use"><p>다음 달에 누구와 함께할지 정할 때 봐요.</p>${add("thank")}</div></li></ul></section>` +
      agendaBox() +
      how()
    );
  },
};
