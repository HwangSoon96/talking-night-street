import { $ } from "./dom";
import { APP, draw, kind, solo } from "./draw";
import { live } from "./live";
import { door, fitDoor } from "./door";
import { S } from "./state";
import { SET } from "./scenes";
import { h0 } from "./entry";
import { loadMap } from "./map";
import { openTalk } from "./talk";

export function size() {
  const st = $("stage");
  if (APP === "qr") {
    st.style.zoom = Math.min(innerWidth / 272, innerHeight / 470);
    return;
  }
  if (live.DEV && innerWidth > 820) {
    const [w, h] = live.ORI === "wide" ? [1044, 810] : [788, 1044];
    st.style.zoom = Math.max(
      0.5,
      Math.min(1, (innerWidth - 40) / (w + 402), (innerHeight - st.offsetTop - 10) / h),
    );
    return;
  }
  st.style.zoom =
    APP !== null || innerWidth < 821
      ? 1
      : Math.max(
          0.62,
          Math.min(1, (Math.min(innerWidth, 1240) - 56) / 1066, (innerHeight - st.offsetTop - 10) / 850),
        );
}

const kinds = () => ["door", "owner", "guest"].map(kind).join() + (innerWidth > 820);

let wasKind = "";

function refit() {
  document.documentElement.classList.toggle("solo", solo());
  const k = kinds();
  if (wasKind && k !== wasKind) {
    const on = !$("door").hidden;
    draw();
    if (on) door(true);
  }
  wasKind = k;
  size();
  fitDoor();
}

export function startLayout() {
  addEventListener("resize", refit);
  if (APP === "" && S.at !== "way")
    $("guest").dataset.in = S.at === "here" ? "here" : S.at === "list" ? "list" : "page";
  if (APP === "owner" && S.o === "hi") $("owner").dataset.in = "page";
  refit();
  draw(true);
  size();
  if (APP === null && !SET[h0]) door(true);
  loadMap();
  if (h0 === "talk") openTalk();
}
