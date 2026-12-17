import {
  INTENT,
  NUM,
  S,
  SHOP,
  WORD,
  able,
  best,
  fits,
  gone0,
  hm,
  josa,
  many,
  now,
  open,
  say,
  settle,
  team,
  until,
  walk,
} from "./state";
import { pic, win } from "./icons";
import { ALLEY } from "./talk";
import { bt, dock, ear, foods, gift, gone1, knew, signs } from "./parts";
import { lane, spoken } from "./owner";
import { far, link, mins } from "./map";
import { AIR, clk, lamp, sb } from "./motion";
import { art, mix, pal } from "./color";

export const TIME = {
  ask: ["day", "수요일 2:10"],
  rain: ["day", "금요일 1:00"],
  sat: ["day", "토요일 11:00"],
  soon: ["dusk", "5:40"],
  off: ["dusk", "5:40"],
};

const facts = () =>
  `<div class="facts gl">${team()
    .map((k) => `<div>${win(k, 1)}${SHOP[k].n}<b>${until(SHOP[k].last)}</b></div>`)
    .join("")}</div>`;

const rep = (a, t, alt) =>
  `<button type="button" data-a="${a}" class="rep ${alt ? "alt" : ""}">${t}</button>`;

export const want = () => (S.food === "카페" ? "카페 가고 싶어요" : S.food + " 먹고 싶어요");

const going = () =>
  `${S.food === "아무거나" ? "" : S.food === "카페" ? "카페에 " : S.food + " 먹으러 "}${S.party === 1 ? "혼자" : S.party + "명이서"} 갈래요`;

export const ANS = { "a-yes": "네, 왔을 거예요", "a-no": "아니요, 안 왔을 거예요", "a-none": "모르겠어요" };

const VIEW = {
  ask: () =>
    !INTENT
      ? {
          t: "이번 금요일 밤,<br>함께 열지 정하고 있어요",
          b: `<div class="card gl"><b>수요일 밤 9시에 정해져요</b>정해지면 여기서 어느 집이 여는지 볼 수 있어요. 지금은 하실 일이 없어요.</div>`,
        }
      : {
          t: "이번 금요일 밤,<br>2차로 오실래요?",
          b: `<div class="card gl"><b>자정까지 함께 열지<br>가게들이 정하고 있어요</b>수요일 밤 9시에 정해져요.</div>${S.said ? `<p class="mine">${going()}</p><div class="tk back"><span class="mk">${ALLEY}</span><div><p class="rp">적어 두었어요.<br>의향은 모두 30팀이에요</p><p class="sub">예약은 아니에요.<br>정해지면 여기서 볼 수 있어요.</p></div></div>` : '<p class="sub" style="padding-top:14px">지금까지 의향 29팀. 예약은 아니에요.</p>'}`,
          d: S.said
            ? bt("unsay", "안 갈래요로 바꾸기")
            : `<p>무엇을 드실래요?</p>${foods()}<div class="step"><button type="button" data-a="less" aria-label="한 명 빼기">−</button><span>${S.party}명</span><button type="button" data-a="more" aria-label="한 명 더하기">+</button></div>${rep("say", going())}`,
        },
  fix: () =>
    settle()
      ? {
          t: `금요일 밤 ${many()} 집이<br>함께 열어요`,
          s: "야장에서 걸어서 8분이에요.",
          b: `<div class="card gl"><b>금요일 저녁 6시부터 안내해요</b>그때 문을 연 집만 보여 드릴게요.</div>${facts()}`,
        }
      : {
          t: "이번 금요일은<br>함께 열지 않아요",
          b: `<div class="card gl"><b>가게 수가 모자랐어요</b>헛걸음하지 않으시도록 금요일에는 가게를 안내하지 않아요.</div>`,
          d: bt("toask", "다음 금요일 보기", 1),
        },
  rain: () => ({
    t: "오늘 밤 네 집이<br>열 예정이에요",
    s: "야장에서 걸어서 8분이에요.",
    b: `<div class="card gl"><b>비 예보가 있어 다시 묻고 있어요</b>오후 5시가 지나면 여는 집이 정해져요.</div>${facts()}`,
  }),
  soon: () => ({
    t: `오늘 밤 ${many()} 집이<br>함께 열어요`,
    s: "야장에서 걸어서 8분이에요.",
    b: `<div class="card gl"><b>6시부터 여기서 안내해요</b>그때 문을 연 집만 보여 드릴게요.</div>${facts()}`,
  }),
  off: () => ({
    t: "오늘은 함께<br>열지 않아요",
    b: `<div class="card gl"><b>가게 수가 모자랐어요</b>헛걸음하지 않으시도록 오늘은 가게를 안내하지 않아요.</div>`,
    d: bt("toask", "다음 금요일 보기", 1),
  }),
  none: () => ({
    t: "아직 문을 연<br>집이 없어요",
    s: "간판이 켜지면 출발해 주세요.",
    b: `<div class="card gl"><b>사장님들이 준비하고 있어요</b>문을 열면 이 화면에 간판이 바로 켜져요. 다시 열지 않으셔도 돼요.</div>${lane(1)}`,
  }),
  end: () => ({
    t: "오늘 안내는<br>끝났어요",
    b: `<div class="card gl"><b>와 주셔서 고맙습니다</b>골목 안내는 밤 11시 30분까지예요. 돌아가시는 길은 조용히 부탁드려요.</div>`,
    d: bt("toask", "다음 금요일 보기", 1),
  }),
  sat: () => ({
    t: "어젯밤 골목에<br>와 주셔서 고마워요",
    s: "네 집이 늦게까지 불을 켰어요.",
    b: `<div class="card gl"><b>다음 금요일에도 여쭐게요</b>함께 열지는 수요일 밤 9시에 정해져요.</div>`,
    d: bt("toask", "다음 금요일 보기", 1),
  }),
  stop: () => ({
    t: "오늘 밤 안내를<br>멈췄어요",
    s: "이웃 주민의 요청이 있었어요.",
    b: `<div class="card gl"><b>새로 출발하지 말아 주세요</b>이미 가게에 계신 분은 그대로 계셔도 돼요. 돌아가시는 길은 조용히 부탁드려요.</div>`,
  }),
  list: () => {
    if (S.alt || S.like.length || S.no.length || S.tell) return { ...told(), told: 1 };
    const a = open(),
      live = open(false),
      any = S.food === "아무거나",
      hit = a.filter((k) => SHOP[k].f === S.food),
      rest = a.filter((k) => SHOP[k].f !== S.food),
      has = live.some((k) => SHOP[k].f === S.food),
      n = live.length,
      near = S.from === "yajang";
    const where = near ? `걸어서 ${walk()}분이에요.` : "모두 이 골목 안에 있어요.";
    const word =
      S.food === "카페" ? "카페" : S.food === "국수" ? "국수집" : S.food === "분식" ? "분식집" : "한식집";
    const me = want();
    return any
      ? {
          t: near ? `옆 골목에 ${NUM[n]} 집이<br>열려 있어요` : `이 골목에 ${NUM[n]} 집이<br>더 열려 있어요`,
          s: near ? walk() + "분만 걸으면 돼요." : where,
          b: signs(a),
        }
      : has
        ? {
            me,
            t: `${word} 한 곳이<br>열려 있어요`,
            s: where,
            b: signs(hit) + `<h3 class="h2">다른 집도 열려 있어요</h3>` + signs(rest),
          }
        : {
            me,
            t: `지금은 주문할 수 있는<br>${josa(word, "이", "가")} 없어요`,
            s: `대신 ${NUM[n]} 집이 열려 있어요. ${near ? `걸어서 ${walk()}분이에요.` : ""}`,
            b:
              signs(hit) +
              signs(rest) +
              `<p class="small">${josa(S.food, "을", "를")} 찾으신 것만 이름 없이 골목에 알려요.</p>`,
          };
  },
  way: () => {
    const gone = S.shop === "korean" && S.full,
      k = gone ? best() : S.shop,
      s = SHOP[k],
      n = mins(k),
      tl = `<div class="tiles"><div><b>${n}분</b>걷기</div><div><b>${far(k)}m</b>거리</div><div><b>${hm(
        now() + n,
      )
        .replace("시 ", ":")
        .replace("분", "")}</b>도착</div></div>`;
    const hd = (w, t, u) =>
      `<div class="hd">${w}<div><h2 class="ttl">${t}</h2><p class="sub">${u}</p></div></div>`;
    if (gone) {
      const only = !S.no.length
        ? "다른 한식집은 지금 없어요."
        : `다른 한식집은 없고, ${josa(S.no.join(", "), "은", "는")} 빼 두었어요.`;
      return S.deny
        ? {
            map: 1,
            d:
              hd(win("korean", 1), "자리가 나면<br>여기서 알려 드릴게요", "이 화면을 켜 두시면 돼요") +
              `<div class="two w"><button type="button" class="bt" disabled>한식집 ${WORD[S.why]}</button>${bt("see", s.n + " 보기", 1)}</div>`,
          }
        : {
            map: 1,
            d:
              hd(`<span class="mk sm">${ALLEY}</span>`, `${s.n}도 볼까요?`, `${gone0()}. ${only}`) +
              tl +
              `<div class="two w">${bt("deny", "괜찮아요")}${bt("see", s.n + " 보기", 1)}</div>`,
          };
    }
    const wet = (S.w === "rain" || S.w === "snow") && S.from === "yajang";
    return {
      map: 1,
      d:
        hd(
          win(k),
          S.back ? "한식집이 다시<br>손님을 받아요" : `${josa(s.n, "으로", "로")} 안내할게요`,
          `마지막 주문은 ${hm(s.last)}이에요`,
        ) +
        tl +
        (s.perk && !S.going
          ? `<p>도착하시면 ${josa(s.perk, "을", "를")} 드려요.${s.gift ? " 달빛상품권도 쓸 수 있어요." : ""}</p>`
          : "") +
        (S.going
          ? "<p>도착하면 문 앞 QR을 찍어 주세요.</p>"
          : wet
            ? "<p>길이 미끄러워 더 걸릴 수 있어요.</p>"
            : "") +
        `<div class="two w">${bt("back", "다른 집")}<a class="bt m" data-a="go" href="${link(k)}" target="_blank" rel="noopener">${S.going ? "길 다시 보기" : "길 찾기"}</a></div>`,
    };
  },
  here: () => {
    const s = SHOP[S.shop],
      at = hm(clk()),
      q = S.ans
        ? `<div class="mine">${ANS[S.ans]}</div><p>알려 주셔서 고맙습니다.</p>${bt("unans", "다시 고르기")}`
        : `<p>안내가 없었어도<br>이 골목에 오셨을까요?</p><div class="dock bare reps in">${Object.entries(ANS)
            .map(([k, t]) => rep(k, t, 1))
            .join("")}</div>`;
    const ticket = `<div class="cpn gl ${S.took === "done" ? "used" : ""}"><div class="hd">${win(S.shop)}<div><b>${s.perk || s.n}</b>${s.perk ? s.n + (s.gift ? gift : "") : `마지막 주문은 ${hm(s.last)}이에요`}</div></div>${s.perk ? `<div class="tear">${S.took === "done" ? `<p role="status"><b>받았어요</b>밤 ${at}</p>` : S.took === "ask" ? `<p>사장님께 이 화면을 보여 주세요.</p>${bt("took", "사장님이 확인했어요", 1)}` : bt("take", "사장님 앞에서 받기", 1)}</div>` : ""}</div>`;
    return {
      me: S.dup ? "한 번 더 찍었어요" : "도착했어요",
      t: S.dup ? "이미 확인됐어요" : "잘 오셨어요",
      s: S.dup ? `밤 ${at}에 한 번 적었어요. 두 번 세지 않아요.` : `마지막 주문은 ${hm(s.last)}이에요.`,
      b:
        ticket +
        `<p class="small">${S.src ? "한 팀이 왔다고만 남겨요." : "어느 안내를 보고 오셨는지는 모른다고 적어요."}<br>예약이나 결제가 아니에요.</p>`,
      d: S.dup || S.took === "ask" ? "" : q,
    };
  },
};

function told() {
  const a = able(),
    live = able(false),
    n = live.length,
    me = S.heard || (S.food === "아무거나" ? "" : want()),
    less = S.no.length
      ? `${josa(S.no.map((f) => (f === "카페" ? f : f === "국수" ? "국수집" : f + "집")).join(", "), "은", "는")} 뺐어요.`
      : "",
    foot = (k) => (k.length ? signs(k) : "");
  if (S.tell === "menu")
    return {
      me,
      t: "메뉴와 가격은<br>확인하지 못했어요",
      s: "어떤 음식을 하는 집인지, 지금 주문할 수 있는지는 알려 드릴 수 있어요.",
      b: knew() + foot(a),
    };
  if (S.tell === "huh")
    return {
      me,
      t: "잘 못 알아들었어요",
      s: "“따뜻한 국물”이나 “분식 빼고”처럼 말씀해 주세요.",
      b: knew() + foot(a),
    };
  if (S.alt)
    return {
      me: SHOP[best()].n + " 보기",
      t: n ? `대신 갈 수 있는<br>${NUM[n]} 집이에요` : "지금은 대신<br>갈 집이 없어요",
      s: `걸어서 ${walk() || 1}분이에요. ${less}`,
      b: foot(a) + gone1(),
    };
  const hit = a.filter(
      (k) => (S.food === "아무거나" || SHOP[k].f === S.food) && (!S.like.length || fits(k).length),
    ),
    rest = a.filter((k) => !hit.includes(k)),
    h = hit.filter((k) => live.includes(k)).length;
  if (!n)
    return { me, t: "말씀에 맞는 집이<br>지금은 없어요", s: "아래 말을 지우면 다시 찾아 드려요.", b: knew() };
  return h
    ? {
        me,
        t: `말씀하신 곳은<br>${NUM[h]} 집이에요`,
        s: `${S.from === "yajang" ? `걸어서 ${walk()}분이에요. ` : ""}${less}`,
        b:
          knew() +
          signs(hit) +
          (rest.length ? '<h3 class="h2">다른 집도 열려 있어요</h3>' + signs(rest) : ""),
      }
    : {
        me,
        t: "꼭 맞는 집은<br>지금 없어요",
        s: `대신 ${NUM[n]} 집이 열려 있어요. ${less}`,
        b: knew() + signs(a),
      };
}

const say1 = () =>
  `<form class="say1" id="wish"><label class="vh" for="wishi">먹고 싶은 것을 말로 적기</label><input id="wishi" autocomplete="off" enterkeyhint="search" maxlength="60" placeholder="${S.heard ? "더 말씀해 주세요" : "무엇을 드시고 싶으세요?"}"><button>찾기</button></form>`;

export const EG = "술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야";

const crowded = () =>
  S.crowd && S.from === "yajang" && S.at === "list" && !S.alt && !S.heard
    ? `<div class="crowd gl" role="status"><i aria-hidden="true"></i><p><b>야장 쪽에 사람이 많아졌어요</b>밤 10시 30분, 여유에서 보통으로</p></div>`
    : "";

const safe = (t) => t.replace(/[&<>"]/g, (x) => `&#${x.charCodeAt()};`);

export function guest(at = S.at) {
  const [t] = TIME[at] || ["night"],
    p = pal("sky", t, S.w),
    v = VIEW[S.stop && ["none", "list", "way"].includes(at) ? "stop" : at](),
    ls = at === "list" && !S.stop;
  if (ls) v.d = say1() + (v.told ? "" : foods());
  const crowd = ls
    ? (S.heard || S.food !== "아무거나" || S.alt
        ? ""
        : `<button type="button" class="eg" data-eg="1">“${EG}”<small>이렇게 말씀하셔도 돼요</small></button>`) +
      '<p class="small">상품권은 달빛상품권을 쓸 수 있는 집이에요. 가게와 혼잡도는 시연용 가상 자료예요.</p>'
    : "";
  if (v.map)
    return `<div class="ph live ${p.lt ? "lt" : ""}" data-at="${at}" style="${p.css};--mapc:${p.lt ? p.a[1] : mix(p.a[1], "#0B1440", 0.22)}"><div class="map" role="region" aria-label="가는 길 지도"></div>${p.lt ? sb() : sb().replace('style="', 'style="color:#fff;')}<div class="top"><span class="wpill gl"><span class="w">${art(t, S.w)}</span>${say[S.w]}</span>${lamp()}<button type="button" class="say" data-say="1">${ear}<span>듣기</span></button></div><div class="body" tabindex="-1"></div><button type="button" class="fit gl" data-a="fit">${pic("길")}전체 길</button><div class="dock gl sheet">${v.d}</div></div>`;
  return `<div class="ph ${p.lt ? "lt" : ""}" data-at="${at}" style="${p.css}">${AIR}${sb()}<div class="top"><span class="w">${art(t, S.w)}</span>${say[S.w]}${t === "night" ? lamp() : ""}<button type="button" class="say" data-say="1">${ear}<span>듣기</span></button></div><div class="body" tabindex="-1">${ls ? crowded() : ""}${v.me ? `<p class="mine">${safe(v.me)}</p>` : ""}<div class="tk"><span class="mk">${ALLEY}</span><div><h2 class="ttl">${spoken(v.t)}</h2>${v.s ? `<p class="sub">${v.s}</p>` : ""}</div></div>${v.b}${crowd}</div>${dock(v.d)}</div>`;
}
