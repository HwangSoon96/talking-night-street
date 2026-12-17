import { $ } from "./dom";

const lab2 = (b, t) => b && (b.querySelector("span").textContent = t);

export let talking = false;

export const hush = () => {
  talking = false;
  window.speechSynthesis?.cancel();
};

export function speak(b) {
  const y = window.speechSynthesis;
  if (talking) {
    hush();
    lab2(b, "듣기");
    return;
  }
  const txt = [
    ...document.querySelectorAll(
      "#guest .ttl,#guest .sub,#guest .sg,#guest .card,#guest .facts div,#guest .tiles div,#guest .dock>p",
    ),
  ]
    .map((e) => e.innerText.replace(/\s+/g, " "))
    .join(". ");
  let st = false;
  const end = () => {
    if (!b.isConnected) return;
    const was = talking;
    talking = false;
    if (was && !st) {
      lab2(b, "소리 없음");
      $("live").textContent = "이 기기에서는 소리를 낼 수 없어요";
      setTimeout(() => b.isConnected && !talking && lab2(b, "듣기"), 4000);
    } else lab2(b, "듣기");
  };
  talking = true;
  lab2(b, "그만");
  if (!y) return end();
  const u = new SpeechSynthesisUtterance(txt);
  u.lang = "ko-KR";
  u.rate = 0.9;
  u.onstart = () => (st = true);
  u.onend = u.onerror = end;
  y.cancel();
  y.speak(u);
}
