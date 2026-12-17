import { INTENT, NUM, RANGES, S, bills, cost, hm, settle, won } from "./state";
import { others, spoken, words } from "./owner";
import { $ } from "./dom";
import { calm, change } from "./motion";
import { pal } from "./color";
import { TIME } from "./guest";
import { live } from "./live";
import { draw } from "./draw";

const C = { ans: [], open: false, log: [], key: "", busy: false, run: 0 };

export const ALLEY =
  '<svg viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M68 40h120a36 36 0 0136 36v76a36 36 0 01-36 36h-62l-42 34v-34H68a36 36 0 01-36-36V76a36 36 0 0136-36z" fill="currentColor" fill-opacity=".2"/><path class="w2" d="M84 88h28v52H84zM144 88h28v52h-28z" fill="currentColor"/></svg>';

const HEAR = "조건은 말로 하셔도 돼요";

const inAsk = () => S.at === "ask" && S.o !== "skip";

export const live2 = () => ["list", "way", "here"].includes(S.at);

const first = () =>
  S.pend
    ? "왜 아직 안 전해졌어요?"
    : S.o === "outq"
      ? "제가 빠지면 다른 집은요?"
      : S.out
        ? "다른 집은 그대로 열어요?"
        : S.at === "ask"
          ? S.o === "wait"
            ? "언제까지 바꿀 수 있어요?"
            : S.o === "skip"
              ? "이번 주 쉬어도 괜찮아요?"
              : HEAR
          : S.at === "fix"
            ? settle()
              ? "한 집이 빠지면 어떻게 돼요?"
              : "왜 안 정해졌어요?"
            : S.at === "off"
              ? "왜 안 정해졌어요?"
              : S.at === "rain"
                ? "비 오면 손님이 줄어요?"
                : S.at === "soon"
                  ? "몇 시까지 주문 받아요?"
                  : S.at === "none"
                    ? "안 누르면 어떻게 돼요?"
                    : S.at === "end"
                      ? "오늘 몇 팀 돌려보냈어요?"
                      : S.at === "sat"
                        ? S.got === null
                          ? "이 금액은 누가 봐요?"
                          : "비용은 어떻게 계산했어요?"
                        : S.full
                          ? "돌아간 손님은 어디로 가요?"
                          : "지금 오는 손님 있어요?";

export const gate = `<button type="button" class="fab" data-a="talk" aria-label="골목에게 묻기">${ALLEY}묻기</button>`;

const chips = () => {
  const c = cost(),
    a = S.pend
      ? ["왜 아직 안 전해졌어요?"]
      : S.o === "outq" || S.out
        ? ["제가 빠지면 다른 집은요?", "다음은 언제 정해요?"]
        : S.at === "ask"
          ? [
              ...(S.o === "skip" ? [] : ["옆집 둘만 열면 나도 열게, 직원은 둘"]),
              ...(c ? [`왜 ${won(c)}이에요?`] : []),
              "열면 손님이 올까요?",
              "왜 금요일이에요?",
              "다른 집 조건은 뭐예요?",
            ]
          : S.at === "fix" && !settle()
            ? ["왜 안 정해졌어요?", "다음은 언제 정해요?"]
            : S.at === "fix" || S.at === "soon" || S.at === "rain"
              ? ["한 집이 빠지면 어떻게 돼요?", "오늘은 못 열 것 같아요", "몇 시까지 주문 받아요?"]
              : S.at === "off"
                ? ["왜 안 정해졌어요?", "다음은 언제 정해요?"]
                : S.at === "sat"
                  ? ["이 금액은 누가 봐요?", "비용은 어떻게 계산했어요?", "다음 주에도 열어야 할까요?"]
                  : S.at === "none"
                    ? ["안 누르면 어떻게 돼요?", "몇 시까지 주문 받아요?"]
                    : S.at === "end"
                      ? ["결과는 언제 봐요?", "돌려보낸 손님은 왜 적어요?"]
                      : S.full
                        ? [
                            "돌아간 손님은 어디로 가요?",
                            "돌려보낸 손님은 왜 적어요?",
                            "몇 시까지 주문 받아요?",
                          ]
                        : ["지금 오는 손님 있어요?", "자리가 다 찼어요", "몇 시까지 주문 받아요?"];
  return [...new Set([...C.ans, ...(first() === HEAR ? [] : [first()]), ...a])]
    .filter((q) => !C.log.some((m) => m.me === q))
    .slice(0, 3);
};

export const withS = (p, f) => {
  const k = { ...S };
  Object.assign(S, p);
  const v = f();
  Object.assign(S, k);
  return v;
};

const costOf = (p) => withS(p, cost);

const btnOf = (a) => document.querySelector(`#owner [data-a=${a}]`);

const NW = { 하나: 1, 한: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4, 다섯: 5 };

const NR = "(\\d+|하나|한|둘|두|셋|세|넷|네|다섯)";

const nv = (w) => NW[w] ?? +w;

function hear(t) {
  const p = {},
    bad = [];
  let m;
  if ((m = t.match(new RegExp(`(?:옆집|옆 집|이웃|다른 집|다른 가게)(?:이|가|은|는|도)?\\s*${NR}`))))
    p.n = nv(m[1]) + 1;
  else if ((m = t.match(new RegExp(`${NR}\\s*(?:집|곳|군데|가게)`)))) p.n = nv(m[1]);
  if (/직원\s*(?:은|을)?\s*(?:없|안 쓰|안 써)|혼자/.test(t)) p.staff = 0;
  else if (
    (m =
      t.match(new RegExp(`(?:직원|알바|사람)(?:은|을|이|도)?\\s*${NR}`)) ||
      t.match(new RegExp(`${NR}\\s*명`)))
  )
    p.staff = nv(m[1]);
  if (/주문|까지/.test(t) && (m = t.match(/(\d+|열한|열두)\s*시\s*(반|\d+\s*분)?/))) {
    const h = { 열한: 11, 열두: 12 }[m[1]] ?? +m[1],
      q = m[2] === "반" ? 30 : parseInt(m[2]) || 0;
    p.last = (h + 12) * 60 + q;
  } else if (/자정/.test(t) && /주문|까지/.test(t)) p.last = 1440;
  if (p.n !== undefined && (p.n < 2 || p.n > 4)) {
    bad.push("함께 열 집은 우리 가게까지 2집에서 4집 사이로 고를 수 있어요.");
    delete p.n;
  }
  if (p.staff > 3) {
    bad.push("더 일할 직원은 3명까지 적을 수 있어요.");
    delete p.staff;
  }
  if (p.last && ![1380, 1410, 1420].includes(p.last)) {
    bad.push("마지막 주문은 밤 11시, 11시 30분, 11시 40분 중에서 고를 수 있어요.");
    delete p.last;
  }
  return { p, bad, any: Object.keys(p).length > 0 };
}

export const staffT = (n) => (n ? n + "명" : "없음");

function propose(p, pledge) {
  const c0 = cost(),
    c1 = costOf(p),
    rows = [];
  if (p.staff !== undefined && p.staff !== S.staff)
    rows.push(["더 일할 직원", `<s>${staffT(S.staff)}</s>${staffT(p.staff)}`]);
  if (p.last && p.last !== S.last) rows.push(["마지막 주문", `<s>${hm(S.last)}</s>${hm(p.last)}`]);
  if (p.n && p.n !== S.n && !pledge) rows.push(["함께 열 집", `<s>${S.n}집</s>${p.n}집 이상`]);
  if (won(c0) !== won(c1)) rows.push(["더 팔아야 할 금액", `<s>${won(c0)}</s>${won(c1)}`]);
  return {
    p,
    pledge,
    h: pledge ? `우리 가게까지 ${p.n || S.n}집 이상 열면<br>금요일 자정까지 열기` : "우리 가게 조건 바꾸기",
    rows,
    c: c1,
  };
}

function reply(t) {
  const has = (r) => r.test(t),
    c = cost(),
    rowsC = () => {
      const b = Math.max(0, 22 - S.close),
        h = 24 - S.close;
      return [
        ["더 여는 시간", h + "시간"],
        ["더 일할 직원", staffT(S.staff)],
        ["추가 인건비", won(10700 * S.staff * (b + (h - b) * (S.five ? 1.5 : 1)))],
        ["재료비까지 채우려면", won(c)],
        ["한식 결제로 치면", bills(c) + "건"],
      ];
    },
    srcC =
      "시급 10,700원, 재료비 40.7%, 한식 결제 1건 6만 7천 원으로 계산했어요. 임대료와 공과금은 빠져 있어요.";
  const go = (a, l) => (btnOf(a) ? [[a, l]] : []),
    ask = has(/\?|까요|나요|어때|얼마|왜|어떻게/);
  if (has(/(다른|옆|이웃|국수집|카페|분식).{0,8}(조건|매출|얼마나|원가|비용)/))
    return { t: "다른 집 조건과 매출은 말씀드릴 수 없어요. 사장님 것도 다른 집에 보이지 않아요." };
  if (has(/안 전해/))
    return { t: "인터넷이 끊겨서 손님 화면은 아직 그대로예요. 연결되면 “다시 보내기”를 눌러 주세요." };

  if (inAsk() && has(/돌아간|못 찾|놓친/) && hear(t).any) {
    const { p, bad } = hear(t),
      c1 = costOf(p),
      q = propose(p);
    return {
      t: bad.length
        ? bad.join(" ")
        : `비용은 ${c1 ? `한식 결제 ${bills(c1)}건이면 채워요` : "더 들지 않아요"}. 손님이 올지는 장담할 수 없어요.`,
      rows: [
        ...(c1 ? [["더 팔아야 할 금액", won(c1)]] : []),
        ["지난주 한식을 못 찾은 손님", S.missed + "팀"],
        ["금요일 밤 지하철 승차", "평소의 1.25배"],
      ],
      src: "손님 기록은 가상이에요. 승차는 서울 열린데이터, 11월 29일까지 8주예요.",
      prop: q.rows.length ? q : undefined,
    };
  }
  if (inAsk() && !has(/왜|빠지|손님|벌/)) {
    const { p, bad, any } = hear(t),
      neg = has(/안 열|못 열|안 돼|말고/);
    if (bad.length) return { t: bad.join(" ") + " 다시 말씀해 주시겠어요?" };
    if (any && !neg) {
      const pl = !ask && has(/열게|열래|연다|열고|열어|열면/) && p.n !== undefined;
      const q = propose(p, pl);
      if (!pl && !q.rows.length) return { t: "지금 조건과 같아요. 바꿀 것은 없어요." };
      return {
        t:
          ask && p.staff !== undefined
            ? q.c
              ? `그러면 ${won(q.c)}을 더 팔아야 비용이 나와요. 이렇게 바꿀까요?`
              : "직원을 더 쓰지 않으면 추가 인건비가 들지 않아요. 이렇게 바꿀까요?"
            : "이렇게 들었어요. 맞으세요?",
        prop: q,
      };
    }
    if (any && neg)
      return { t: "몇 집 이상이면 여실지만 한 번 더 말씀해 주세요. 예를 들면 “세 집 이상이면 열게요”예요." };
  }
  if (has(/쉴|쉬고|쉬려|못 열|안 열|못 여/) && !ask)
    return S.at === "ask"
      ? {
          t: "이번 주는 쉬셔도 돼요. 아래를 눌러 주셔야 기록돼요.",
          act: [...go("skip", "이번 주는 쉴게요"), ...go("dropq", "약속 거두기")],
        }
      : {
          t: "알겠어요. 아래를 누르시면 한 번 더 여쭤볼게요.",
          act: [...go("askout", "못 열게 됐어요"), ...go("rainno", "오늘은 쉴게요")],
        };
  if (!ask && has(/자리|만석|꽉/))
    return {
      t: btnOf("full")
        ? "제가 대신 누르지는 않아요. 아래를 누르시면 바로 간판이 꺼져요."
        : "지금은 누르실 것이 없어요.",
      act: go("full", "만석이에요"),
    };
  if (!ask && has(/재료|떨어/))
    return {
      t: btnOf("sold")
        ? "제가 대신 누르지는 않아요. 아래를 누르시면 바로 간판이 꺼져요."
        : "지금은 누르실 것이 없어요.",
      act: go("sold", "재료 떨어졌어요"),
    };
  if (has(/쉬어도/))
    return { t: "네, 괜찮아요. 쉬시는 것은 다른 집에 따로 알리지 않아요. 다음 주에 다시 여쭐게요." };
  if (has(/다음 주에도/))
    return S.got !== null && S.got >= 0 && c
      ? RANGES[S.got][1] >= c
        ? {
            t: "어젯밤은 비용을 채우셨어요. 다음 주도 그럴지는 제가 장담할 수 없어요.",
            rows: [
              ["적어 주신 매출", RANGES[S.got][0]],
              ["더 연 비용", won(c)],
            ],
          }
        : {
            t:
              RANGES[S.got][2] < c
                ? "어젯밤은 비용에 못 미쳤어요. 같은 인원으로 여실지는 다시 생각해 보시는 게 좋겠어요."
                : "적어 주신 구간만으로는 비용을 채웠는지 알 수 없어요.",
            rows: [
              ["적어 주신 매출", RANGES[S.got][0]],
              ["더 연 비용", won(c)],
            ],
          }
      : { t: "어젯밤 매출을 적어 주시면 비용을 채웠는지 알려 드릴 수 있어요." };
  if (has(/비 오|비오|비가|눈 오|날씨/))
    return { t: "비가 오면 손님이 줄지는 저도 몰라요. 기록이 아직 없어요. 오후 5시까지만 정해 주세요." };
  if (has(/손님이? 올|손님.*많|벌|남을까|장사|돈이 돼|늘까/))
    return {
      t:
        S.past === "warn"
          ? "장담할 수 없어요. 지난 두 번은 비용을 채우지 못하셨어요."
          : "장담할 수는 없어요. 제가 아는 것은 여기까지예요.",
      rows: [
        ...(INTENT ? [["2차로 가겠다는 의향", (S.said ? 30 : 29) + "팀"]] : []),
        ...(S.past === "invite" ? [["지난 금요일 돌려보낸 손님", S.prev + "팀"]] : []),
        ...(S.missed ? [["골목에서 한식을 못 찾은 손님", S.missed + "팀"]] : []),
        ...(c ? [["더 팔아야 할 금액", won(c)]] : []),
      ],
      src: "손님 기록은 시연용 가상 자료예요.",
    };
  if (has(/금요일|요일/) && has(/왜|유리|근거/))
    return {
      t: "금요일 밤에는 화양동에서 지하철을 타는 분이 평소보다 많아요. 우리 골목에 오실지는 따로 봐야 해요.",
      rows: [["금요일 밤 9시~자정", "평소의 1.25배"]],
      src: "서울 열린데이터, 11월 29일까지 8주",
    };
  if (has(/안 정해/))
    return S.rest
      ? { t: "이번 주는 쉬기로 하셨어요. 나머지 세 집만으로는 조건이 맞지 않았어요." }
      : {
          t: `사장님의 약속이 ${S.n}집 이상이었어요. 한 집이 빠질 때까지 대비하려면 ${S.n + 1}집이 필요했는데 모자랐어요.`,
        };
  if (has(/어디로/))
    return {
      t: `QR을 찍으시면 지금 주문할 수 있는 ${NUM[others()]} 집을 보여 드려요. 다시 자리가 나면 간판을 켜 주세요.`,
      act: go("showqr", "손님에게 QR 보여 주기"),
    };
  if (has(/왜 적어/))
    return {
      t: "몇 팀을 놓쳤는지 알아야 다음 주에 같이 열지 정할 수 있어요. 다음 수요일에 제가 이 숫자부터 말씀드릴게요.",
    };
  if (has(/몇 팀|돌려보/))
    return {
      t: S.away
        ? `${S.away}팀을 적어 두셨어요. 다음 수요일에 다시 말씀드릴게요.`
        : "아직 적으신 손님이 없어요. 화면에서 더하기를 누르시면 돼요.",
    };
  if (has(/오는 손님|몇 명|손님 있/))
    return live2() && !S.full
      ? {
          t: S.came
            ? "방금 한 팀이 도착했어요."
            : `지금 ${2 + (S.going === "korean" ? 1 : 0)}팀이 길 찾기를 누르고 오고 있어요. 다른 데로 가실 수도 있어요.`,
          src: "어떤 분인지는 저도 알 수 없어요. 이름이나 번호를 받지 않아요.",
        }
      : { t: "지금은 우리 간판이 꺼져 있어 안내받은 손님이 없어요." };
  if (has(/비용|얼마|원이에요|계산|인건비|손익/))
    return c
      ? {
          t: `직원 ${S.staff}명이 ${24 - S.close}시간 더 일하는 비용이에요. 이만큼은 더 파셔야 손해가 아니에요.`,
          rows: rowsC(),
          src: srcC,
        }
      : { t: "직원을 더 쓰지 않으시니 추가 인건비가 들지 않아요. 사장님의 시간은 넣지 않은 계산이에요." };
  if (has(/빠지|그대로 열/))
    return { t: "나머지 세 집은 그대로 열어요. 한 집이 빠져도 모두의 조건이 지켜지도록 정했거든요." };
  if (has(/언제까지|바꿀 수|바꾸/))
    return S.at === "ask"
      ? { t: "수요일 밤 9시까지요. 그 전에는 몇 번이고 바꾸셔도 돼요.", act: go("edit", "조건 바꾸기") }
      : { t: "이번 주 조건은 이미 정해졌어요. 다음 금요일을 정할 때 바꾸실 수 있어요." };
  if (has(/언제/))
    return {
      t:
        S.at === "end" || S.full
          ? "내일 낮에 보여 드릴게요. 매출은 구간만 한 번 눌러 주시면 돼요."
          : "다음 주 수요일 낮에 다시 여쭐게요. 밤 9시에 정해져요.",
    };
  if (has(/안 누르/))
    return {
      t: "손님 화면에 우리 가게가 나오지 않아요. 문을 여신 다음에 눌러 주세요.",
      act: go("opened", "열었어요"),
    };
  if (has(/몇 시/))
    return { t: `우리 집 마지막 주문은 밤 ${hm(S.last)}이에요. 그때가 되면 간판은 저절로 꺼져요.` };
  if (has(/누가 봐|누가 보/)) return { t: "사장님만 볼 수 있어요. 다른 집에는 보이지 않아요." };
  if (has(/몇 집|몇 곳|몇 가게/))
    return S.at === "ask"
      ? { t: "아직 저도 말씀드릴 수 없어요. 수요일 밤 9시에 한꺼번에 정해져요." }
      : settle() && S.at !== "off"
        ? { t: S.out ? "우리 집을 빼고 세 집이 열어요." : "우리 집까지 네 집이 함께 열기로 했어요." }
        : { t: "이번 금요일에는 함께 열지 않아요." };
  if (has(/상품권/))
    return { t: "달빛상품권은 같은 행정동의 가맹점에서 오후 5시부터 자정까지 쓸 수 있어요." };
  if (has(/^(안녕|여보세요|저기)/))
    return { t: "네, 사장님. 약속, 비용, 손님 기록을 물어보시면 말씀드릴게요." };
  return { t: "그건 제가 답할 수 있는 게 아니에요. 약속, 비용, 손님 기록은 말씀드릴 수 있어요." };
}

const DUO = "우리 조건을 3곳으로 낮추고 알바 1명 쓰면 해볼 만해? 지난번에 한식 찾다가 돌아간 사람 많았어?";

const opener = () =>
  S.pend || S.o === "outq" || S.out
    ? { t: "무엇이 궁금하세요?" }
    : S.at === "ask" && S.o !== "skip" && S.o !== "wait"
      ? { q: "몇 집이 함께 열면 여실 건가요?", ans: ["세 집 이상이면 열게요", DUO] }
      : S.at === "none"
        ? { q: "오늘 문 여실 수 있으세요?", ans: ["오늘은 못 열 것 같아요"] }
        : live2() && !S.full
          ? { q: "지금 자리는 남아 있나요?", ans: ["자리가 다 찼어요", "재료가 떨어졌어요"] }
          : { t: "무엇이 궁금하세요?" };

const ASKN = "그러면 몇 집 이상일 때 여실 건가요?";

const ASKS = "직원 수를 바꿔서 계산해 볼까요?";

const follow = (t, m) => {
  if (!inAsk() || S.o === "wait" || m.prop || m.act?.length || m.retry) return m;
  const q =
    /비용|얼마|원이에요|계산|인건비/.test(t) && m.rows
      ? {
          q: ASKS,
          ans: [S.staff === 2 ? "직원 1명이면 얼마예요?" : "직원 2명이면 얼마예요?", "직원 없으면 얼마예요?"],
        }
      : /올까|올지|요일/.test(t)
        ? { q: ASKN, ans: ["세 집 이상이면 열게요", "네 집 이상이면 열게요"] }
        : null;
  return q && !C.log.some((x) => x.q === q.q) ? { ...m, ...q } : m;
};

const doing = (t) =>
  inAsk() && hear(t).any
    ? "말씀을 조건으로 옮기고 있어요"
    : /비용|얼마|원이에요|계산|인건비/.test(t)
      ? "비용을 계산하고 있어요"
      : /손님|팀/.test(t)
        ? "손님 기록을 보고 있어요"
        : "기록을 보고 있어요";

const wait = (t) => {
  $("log").insertAdjacentHTML(
    "beforeend",
    `<div class="wait"><span class="pend" aria-hidden="true"><i></i><i></i><i></i><i></i></span><p>${t}</p></div>`,
  );
  tail();
};

const unwait = () =>
  $("log")
    .querySelectorAll(".wait")
    .forEach((e) => e.remove());

const askH = (q, live, n) =>
  `<div class="qn"><span class="mk">${ALLEY}</span><p>${live ? spoken(q, n) : q}</p></div>`;

const msgH = (m, i, live) =>
  m.me
    ? `<p class="me">${m.me.replace(/[&<>"]/g, (x) => `&#${x.charCodeAt()};`)}</p>`
    : `<div class="it ${live ? "fresh" : ""}" style="--n:${m.t ? words(m.t) : 0}">${m.t ? `<p>${live ? spoken(m.t) : m.t}</p>` : ""}${m.rows ? `<dl>${m.rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>` : ""}${m.src ? `<p class="src">${m.src}</p>` : ""}${m.prop ? `<div class="prop ${m.done ? "" : "draft"}">${m.done ? "" : '<span class="mark">아직 저장 전</span>'}<h3>${m.prop.h}</h3>${m.prop.rows.length ? `<dl>${m.prop.rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>` : ""}${m.done ? `<p class="done">${m.done}</p>` : `<div class="two w"><button type="button" class="bt" data-t="no" data-i="${i}">아니에요</button><button type="button" class="bt m" data-t="yes" data-i="${i}">${m.prop.pledge ? "맞아요, 약속할게요" : "맞아요, 바꿀게요"}</button></div>`}</div>` : ""}${m.act?.length ? `<div class="acts">${m.act.map(([a, l]) => `<button type="button" class="bt m" data-t="do" data-do="${a}">${l}</button>`).join("")}</div>` : ""}${m.retry ? `<div class="acts"><button type="button" class="bt" data-t="again">다시 묻기</button></div>` : ""}${m.q ? askH(m.q, live, m.t ? words(m.t) + (m.rows ? 10 : 5) : 0) : ""}</div>`;

const put = (m) => {
  C.log.push(m);
  const l = $("log");
  l.insertAdjacentHTML("beforeend", msgH(m, C.log.length - 1, true));
  if (!m.me) C.ans = m.ans || [];
  if (m.q && m.t) {
    const e = l.lastElementChild,
      run = C.run;
    setTimeout(
      () => {
        if (run === C.run && e.isConnected && l.scrollHeight > l.clientHeight)
          l.scrollTo({ top: l.scrollHeight, behavior: calm() ? "auto" : "smooth" });
      },
      calm() ? 0 : words(m.t) * 50 + 500,
    );
  }
  tail();
  return l.lastElementChild;
};

const tail = () => {
  const l = $("log"),
    q = [...l.querySelectorAll(".me")].pop() || l.lastElementChild;
  l.scrollTo({ top: q.offsetTop - l.offsetTop - 6, behavior: calm() ? "auto" : "smooth" });
};

const chipsNow = () => {
  const said = C.log[C.log.length - 1];
  $("talk").classList.toggle("new", !C.busy && C.log.length < 2);
  $("talk").classList.toggle("turn", !C.busy && !!said?.q);
  $("talk").style.setProperty(
    "--n",
    said ? (said.t ? words(said.t) + (said.rows ? 10 : 5) : 0) + (said.q ? words(said.q) : 0) : 0,
  );
  $("chips").innerHTML =
    C.busy || (said?.prop && !said.done)
      ? ""
      : chips()
          .map((q, i) => `<button type="button" data-t="q" style="--i:${i}">${q}</button>`)
          .join("");
  $("chips").scrollLeft = 0;
};

function send(t) {
  t = t.trim();
  if (!t || C.busy) return;
  unwait();
  C.ans = [];
  put({ me: t });
  C.busy = true;
  $("talk").classList.add("busy");
  chipsNow();
  const run = ++C.run;
  wait(doing(t));
  $("log").focus({ preventScroll: true });
  setTimeout(() => {
    if (run !== C.run) return;
    unwait();
    C.busy = false;
    $("talk").classList.remove("busy");
    put(
      S.cut
        ? { t: "인터넷이 끊겨 답을 찾지 못했어요. 화면의 버튼은 그대로 쓰실 수 있어요.", retry: t }
        : follow(t, reply(t)),
    );
    chipsNow();
  }, 1300);
}

export function openTalk() {
  const k = S.at + S.o + S.full + S.out + S.past;
  if (k !== C.key) {
    C.log = [];
    C.key = k;
    $("log").innerHTML = "";
  }
  C.open = true;
  talkSync();
  $("tki").innerHTML = ALLEY;
  $("log").focus({ preventScroll: true });
  if (C.log.length) return chipsNow();
  unwait();
  C.ans = [];
  $("chips").innerHTML = "";
  $("talk").classList.remove("turn");
  wait("기록을 보고 있어요");
  const run = ++C.run;
  setTimeout(() => {
    if (run !== C.run) return;
    unwait();
    put(opener());
    chipsNow();
  }, 900);
}

export function closeTalk(back = true) {
  if (!C.open) return;
  C.open = false;
  C.run++;
  unwait();
  C.busy = false;
  $("talk").classList.remove("busy");
  talkSync();
  if (back) document.querySelector("#owner [data-a=talk]")?.focus({ preventScroll: true });
}

export function talkSync() {
  const e = $("talk");
  e.hidden = !C.open;
  $("owner").inert = C.open;
  if (C.open) e.style.cssText = pal("sky", (TIME[S.at] || ["night"])[0], S.w).css;
}

export function startTalk() {
  $("talk").addEventListener("click", (e) => {
    e.stopPropagation();
    const b = e.target.closest("[data-t]");
    if (!b) return;
    const k = b.dataset.t,
      m = C.log[b.dataset.i];
    if (k === "close") closeTalk();
    else if (k === "q") send(b.textContent);
    else if (k === "again") {
      const r = [...C.log].reverse().find((x) => x.retry);
      send(r.retry);
    } else if (k === "do") {
      closeTalk(false);
      live.last = 0;
      const x = btnOf(b.dataset.do);
      x?.click();
    } else if (k === "yes" || k === "no") {
      const ok = k === "yes" && inAsk(),
        el = $("log").children[+b.dataset.i];
      m.done = ok ? (m.prop.pledge ? "약속했어요" : "바꿨어요") : "그대로 두었어요";
      el.outerHTML = msgH(m, +b.dataset.i);
      if (ok) {
        Object.assign(S, m.prop.p);
        if (m.prop.pledge) {
          S.o = "wait";
          S.rest = false;
        } else if (S.o === "terms" || S.o === "hi") S.o = "";
        C.key = S.at + S.o + S.full + S.out + S.past;
        change(() => draw());
      }
      put({
        t: ok
          ? m.prop.pledge
            ? "약속을 받아 두었어요. 수요일 밤 9시에 정해지면 알려 드릴게요. 그 전에는 바꾸셔도 돼요."
            : `조건을 바꿨어요.${S.o === "wait" ? "" : " 약속은 화면에서 “열게요”를 누르셔야 돼요."}`
          : "그대로 둘게요. 다시 말씀하시거나 화면에서 직접 고르셔도 돼요.",
      });
      chipsNow();
      $("log").focus({ preventScroll: true });
    }
  });
  $("say2").addEventListener("submit", (e) => {
    e.preventDefault();
    const i = $("sayi"),
      v = i.value;
    if (C.busy) return;
    i.value = "";
    send(v);
  });
  document.addEventListener("keydown", (e) => {
    if (!C.open) return;
    if (e.key === "Escape") closeTalk();
    else if (e.key === "Tab" && $("talk").contains(document.activeElement)) {
      const f = [...$("talk").querySelectorAll("button:not(.veil),input")],
        a = f[0],
        z = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === a || document.activeElement === $("log"))) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    }
  });
}
