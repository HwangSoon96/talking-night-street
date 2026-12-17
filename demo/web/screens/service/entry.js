import { APP } from "./draw";
import { SET, jump } from "./scenes";
import { S } from "./state";
import { ORIGIN_CODE, SHOP_CODE, keyOf } from "./qr";

const par = new URLSearchParams(location.search);

const visitCode = location.pathname.startsWith("/v/") ? location.pathname.split("/")[2] : "";

export const h0 = location.hash.slice(1);

export function startEntry() {
  if (APP !== null)
    document.body.classList.add("app", "app-" + (["owner", "qr"].includes(APP) ? APP : "guest"));
  if (SET[h0]) Object.assign(S, jump(h0));
  else if (APP === null || APP === "owner") Object.assign(S, jump("hi"));
  {
    const f = keyOf(ORIGIN_CODE, par.get("from")),
      k = keyOf(SHOP_CODE, visitCode),
      arrived = !!k;
    if (par.get("full") === "1") S.full = true;
    if (arrived) {
      S.shop = k;
      S.at = "here";
    }
    if (arrived)
      try {
        const key = S.shop + new Date().toDateString();
        S.src = !!(f || localStorage.getItem("from"));
        S.dup = localStorage.getItem("arrived") === key;
        localStorage.setItem("arrived", key);
      } catch {}
    try {
      if (f) localStorage.setItem("from", f);
      S.from = f || (arrived && localStorage.getItem("from")) || S.from;
    } catch {
      S.from = f || S.from;
    }
  }
}
