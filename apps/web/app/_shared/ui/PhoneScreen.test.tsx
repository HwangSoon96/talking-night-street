import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { domMax, LazyMotion, MotionGlobalConfig } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSession } from "@/app/_shared/session/store";
import { PhoneScreen } from "./PhoneScreen";

const NIGHT = "2026-12-19T14:31:00Z";

describe("PhoneScreen", () => {
  beforeEach(() => {
    useSession.setState({ light: false });
  });

  it("이름 붙은 본문과 날씨 글을 보이고 상단에 시각 글은 없다", () => {
    render(
      <PhoneScreen time="night" weather="rain" now={NIGHT} label="손님 화면">
        <p>안내</p>
      </PhoneScreen>,
    );
    expect(screen.getByRole("main", { name: "손님 화면" })).toHaveTextContent("안내");
    expect(screen.getByText("비가 와요")).toBeInTheDocument();
  });

  it("밤에는 밝게 보기 버튼이 있고 누르면 어둡게 보기로 바뀐다", async () => {
    render(
      <PhoneScreen time="night" weather="sun" now={NIGHT} label="화면">
        <p>안내</p>
      </PhoneScreen>,
    );
    const toggle = screen.getByRole("button", { name: "밝게" });
    expect(toggle).not.toHaveAttribute("aria-label");
    expect(toggle).not.toHaveAttribute("aria-pressed");
    await userEvent.click(toggle);
    expect(useSession.getState().light).toBe(true);
    expect(screen.getByRole("button", { name: "어둡게" })).toBeInTheDocument();
  });

  it("날씨 줄은 banner 랜드마크 안에 있다", () => {
    render(
      <PhoneScreen time="night" weather="sun" now={NIGHT} label="화면">
        <p>안내</p>
      </PhoneScreen>,
    );
    expect(within(screen.getByRole("banner")).getByText("맑아요")).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).queryByText(/11시/)).not.toBeInTheDocument();
  });

  it("낮에는 밝게 보기 버튼이 없다", () => {
    render(
      <PhoneScreen time="day" weather="sun" now="2026-12-19T03:00:00Z" label="화면">
        <p>안내</p>
      </PhoneScreen>,
    );
    expect(screen.queryByRole("button", { name: /밝게|어둡게/ })).not.toBeInTheDocument();
  });

  it("actions, dock, map을 각자 자리에 놓는다", () => {
    render(
      <PhoneScreen
        time="night"
        weather="sun"
        now={NIGHT}
        label="화면"
        actions={<button>둘러보기</button>}
        dock={<button>만석이에요</button>}
        map={<div>지도</div>}
      >
        <p>안내</p>
      </PhoneScreen>,
    );
    expect(screen.getByRole("button", { name: "둘러보기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "만석이에요" })).toBeInTheDocument();
    expect(screen.getByText("지도")).toBeInTheDocument();
  });
});

describe("PhoneScreen 화면 안 전환", () => {
  it("내용이 바뀌면 새 내용을 기다리지 않고 보이고, 나가는 본문과 아래 카드는 누를 수 없다", () => {
    MotionGlobalConfig.skipAnimations = false;
    const step = (name: string) => (
      <LazyMotion features={domMax} strict>
        <PhoneScreen
          time="night"
          weather="sun"
          now={NIGHT}
          label="화면"
          contentKey={name}
          dock={<button>{name} 버튼</button>}
        >
          <p>{name} 본문</p>
        </PhoneScreen>
      </LazyMotion>
    );
    const { rerender } = render(step("목록"));

    rerender(step("길"));

    expect(screen.getByText("길 본문").closest("[inert]")).toBeNull();
    expect(screen.getByText("길 버튼").closest("[inert]")).toBeNull();
    expect(screen.getByText("목록 본문").closest("[inert]")).not.toBeNull();
    expect(screen.getByText("목록 버튼").closest("[inert]")).not.toBeNull();
  });
});

describe("PhoneScreen 아래 카드 높이", () => {
  type Observed = { callback: ResizeObserverCallback; targets: Element[] };
  let observers: Observed[] = [];

  beforeEach(() => {
    observers = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        record: Observed;
        constructor(callback: ResizeObserverCallback) {
          this.record = { callback, targets: [] };
          observers.push(this.record);
        }
        observe(target: Element) {
          this.record.targets.push(target);
        }
        unobserve() {}
        disconnect() {
          this.record.targets = [];
        }
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  const resizeTo = (height: number) =>
    act(() => {
      for (const { callback, targets } of observers) {
        callback(
          targets.map(
            (target) =>
              ({ target, borderBoxSize: [{ blockSize: height, inlineSize: 300 }] }) as never,
          ),
          {} as ResizeObserver,
        );
      }
    });

  const sheetOf = () =>
    screen.getByRole("main").parentElement?.style.getPropertyValue("--sheet") ?? "";

  it("지도가 있으면 아래 카드 높이를 재서 화면에 --sheet로 준다", () => {
    render(
      <PhoneScreen
        time="night"
        weather="sun"
        now={NIGHT}
        label="화면"
        map={<div>지도</div>}
        dock={<button>길 안내</button>}
      >
        <p>안내</p>
      </PhoneScreen>,
    );
    expect(sheetOf()).toBe("");

    resizeTo(232);
    expect(sheetOf()).toBe("232px");

    resizeTo(310);
    expect(sheetOf()).toBe("310px");
  });

  it("지도가 없으면 재지 않는다", () => {
    render(
      <PhoneScreen time="night" weather="sun" now={NIGHT} label="화면" dock={<button>확인</button>}>
        <p>안내</p>
      </PhoneScreen>,
    );
    expect(observers.flatMap((observer) => observer.targets)).toEqual([]);
    expect(sheetOf()).toBe("");
  });
});
