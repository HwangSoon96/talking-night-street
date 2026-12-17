import { $ } from "./dom";
import { closeTalk } from "./talk";
import { live } from "./live";
import { S } from "./state";
import { jump } from "./scenes";
import { draw } from "./draw";
import { door } from "./door";
import { code, url } from "./qr";

export function ask1(k) {
  const D = $("dlg");
  if (k === "close") {
    D.close();
    return;
  }
  if (k === "yes") {
    D.close();
    closeTalk(false);
    live.LOG = [];
    try {
      for (const x of ["alley.night", "from", "arrived"]) localStorage.removeItem(x);
    } catch {}
    S.cut = false;
    Object.assign(S, jump("hi"));
    history.replaceState(null, "", location.pathname);
    draw(true);
    door(true);
    return;
  }
  D.innerHTML =
    k === "reset"
      ? `<h2>처음부터 다시 할까요?</h2><p>이 기기에 남은 시연 기록이 지워져요. 공공데이터와 화면 밝기는 그대로예요.</p><div class="row"><button type="button" class="b" data-dlg="close">그만두기</button><button type="button" class="b m" data-dlg="yes">지우고 처음부터</button></div>`
      : `<h2>휴대폰으로 보기</h2><p>같은 와이파이에서 휴대폰이나 태블릿 카메라로 찍어 주세요. 거기서 누른 것은 아직 이 화면과 이어지지 않아요.</p><div class="qr2"><figure>${code(url.yajang())}<figcaption>손님</figcaption></figure><figure>${code(url.owner())}<figcaption>사장님</figcaption></figure></div><div class="row"><button type="button" class="b m" data-dlg="close">닫기</button></div>`;
  D.showModal();
}
