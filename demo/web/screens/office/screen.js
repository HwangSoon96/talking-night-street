import { FAKE, REAL } from "./parts";
import { live } from "./live";
import { $, still } from "./view-state";
import { V } from "./report";
import { play, stop, tick } from "./player";
import { FROM, kind, load } from "./record";
import { TODO, agendaIn } from "./agenda";
import { guest } from "./share";
import { place } from "./night";

const TABS = {
  plan: "수요일, 약속 확정",
  live: "금요일 밤, 영업 중",
  morning: "토요일 아침, 하룻밤",
  month: "한 달 모아 보기",
};

const FOOT = `<footer class="foot"><p>${FAKE} 가게, 손님, 매출, 혼잡도는 보여 드리기 위한 예시예요. 실제로 운영한 결과가 아니에요.</p><p>${REAL} 서울 열린데이터광장 자료를 팀이 계산했어요. 기간은 숫자 옆에 적었어요.</p></footer>`;

function draw() {
  document.body.dataset.when = live.when;
  $("tabs").innerHTML = Object.entries(TABS)
    .map(([k, v]) => `<button data-when="${k}" aria-pressed="${k === live.when}">${v}</button>`)
    .join("");
  $("main").innerHTML = V[live.when]() + FOOT;
  live.said = "";
  tick();
}

function go(w) {
  if (w === live.when) return;
  stop();
  const run = () => {
    live.when = w;
    if (w !== "morning" && !["ok", "demo"].includes(kind)) load("demo");
    if (w === "live") live.now = FROM + 30;
    history.replaceState(null, "", "#" + w);
    draw();
    document.querySelector(`#tabs [data-when=${w}]`).focus({ preventScroll: true });
  };
  document.startViewTransition && !still() ? document.startViewTransition(run) : run();
}

export function startScreen() {
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.when) return go(b.dataset.when);
    if (b.dataset.kind) {
      const k = b.dataset.kind,
        run = () => {
          load(k);
          draw();
          document.querySelector(`[data-kind=${k}]`).focus({ preventScroll: true });
          $("live").textContent = $("h1").textContent;
        };
      return void (document.startViewTransition && !still() ? document.startViewTransition(run) : run());
    }
    if (b.dataset.add) {
      const k = b.dataset.add,
        on = !live.agenda.includes(k);
      live.agenda = on ? [...live.agenda, k] : live.agenda.filter((a) => a !== k);
      try {
        localStorage.setItem("office.agenda", JSON.stringify(live.agenda));
      } catch {}
      b.setAttribute("aria-pressed", on);
      b.textContent = on ? "안건에 담았어요" : "회의 안건에 담기";
      $("agbox").innerHTML = agendaIn();
      $("live").textContent = on ? "안건에 담았어요. " + TODO[k] : "안건에서 뺐어요";
      return;
    }
    if ("print" in b.dataset) return print();
    if (b.id === "play") return play();
    if (b.id === "copy") {
      try {
        await navigator.clipboard.writeText(guest());
        b.textContent = "복사했어요";
      } catch {
        const s = getSelection();
        s.selectAllChildren($("url"));
        b.textContent = "주소를 길게 눌러 복사하세요";
      }
      $("live").textContent = b.textContent;
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "t") {
      stop();
      live.now = +e.target.value;
      tick();
    }
  });
  addEventListener("resize", place);
  addEventListener("beforeprint", () => {
    document.querySelectorAll("details").forEach((d) => (d.open = true));
    place();
  });
  matchMedia("print").addEventListener("change", place);
  addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if (V[h]) go(h);
  });
  if (V[location.hash.slice(1)]) live.when = location.hash.slice(1);
  live.agenda = live.agenda.filter((k) => TODO[k]);
  load("demo");
  draw();
  addEventListener("storage", (e) => {
    if (e.key === "alley.night") {
      load("demo");
      draw();
    }
  });
  document.fonts?.ready.then(place);
}
