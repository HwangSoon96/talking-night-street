import { act, screen, waitFor } from "@testing-library/react";
import { StrictMode, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SheetHeightContext } from "@/app/_shared/ui/sheet";
import { renderApp } from "@/tests/render";
import { resetKakaoSdk } from "./kakao-sdk";
import { WalkMap, type WalkMapProps } from "./WalkMap";

type Recorded = { setMap: ReturnType<typeof vi.fn<(...args: unknown[]) => void>> };

function installFakeKakao() {
  const maps: { setBounds: ReturnType<typeof vi.fn<(...args: unknown[]) => void>> }[] = [];
  const polylines: Recorded[] = [];
  const overlays: Recorded[] = [];
  class FakeMap {
    setBounds = vi.fn<(...args: unknown[]) => void>();
    relayout = vi.fn<(...args: unknown[]) => void>();
    constructor() {
      maps.push(this);
    }
  }
  class FakeLine {
    setMap = vi.fn<(...args: unknown[]) => void>();
    setPath = vi.fn<(...args: unknown[]) => void>();
    constructor() {
      polylines.push(this);
    }
  }
  class FakeOverlay {
    setMap = vi.fn<(...args: unknown[]) => void>();
    constructor() {
      overlays.push(this);
    }
  }
  class FakeLatLng {
    constructor(
      public lat: number,
      public lng: number,
    ) {}
  }
  class FakeBounds {
    extend = vi.fn<(...args: unknown[]) => void>();
  }
  window.kakao = {
    maps: {
      load: (callback: () => void) => callback(),
      Map: FakeMap,
      Polyline: FakeLine,
      CustomOverlay: FakeOverlay,
      LatLng: FakeLatLng,
      LatLngBounds: FakeBounds,
    },
  } as unknown as typeof window.kakao;
  return { maps, polylines, overlays };
}

const sdkScript = () =>
  document.head.querySelector<HTMLScriptElement>("script[src*='dapi.kakao.com']");

const baseProps: WalkMapProps = { from: "Y01", target: "N", openShops: ["S", "C"] };

let update: (next: Partial<WalkMapProps>) => void = () => undefined;
let resize: (height: number) => void = () => undefined;

function Harness() {
  const [props, setProps] = useState(baseProps);
  useEffect(() => {
    update = (next) => setProps((current) => ({ ...current, ...next }));
  }, []);
  return <WalkMap {...props} />;
}

beforeEach(() => {
  resetKakaoSdk();
  vi.stubEnv("NEXT_PUBLIC_KAKAO_JS_KEY", "");
});

afterEach(() => {
  sdkScript()?.remove();
  delete window.kakao;
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("WalkMap 약도", () => {
  it("키가 없으면 같은 좌표의 약도와 까닭, 가상 표시, 출처, 거리 글을 보인다", () => {
    renderApp(<WalkMap {...baseProps} />);
    const region = screen.getByRole("region", { name: "밤골국수까지 가는 길 지도" });
    expect(region).toHaveTextContent("카카오맵 키가 없어 약도로 보여요");
    expect(region).toHaveTextContent("가게 위치는 가상이에요");
    expect(region).toHaveTextContent("© OpenStreetMap contributors");
    expect(region).toHaveTextContent("야장에서 약 630m");
    expect(sdkScript()).toBeNull();
  });

  it("까닭과 가상 표시, 출처를 길과 겹치지 않는 한 자리에 모은다", () => {
    renderApp(<WalkMap {...baseProps} />);
    const notes = screen.getByText("카카오맵 키가 없어 약도로 보여요").closest("[data-notes]");
    expect(notes).not.toBeNull();
    expect(notes).toHaveTextContent("가게 위치는 가상이에요");
    expect(notes).toHaveTextContent("© OpenStreetMap contributors");
    expect(notes?.querySelector("svg")).toBeNull();
  });

  it("가게에서 출발하면 그 가게 이름에서 잰 거리를 적는다", () => {
    renderApp(<WalkMap {...baseProps} from="H" />);
    expect(screen.getByRole("region")).toHaveTextContent("달밤한식당에서 약 60m");
  });

  it("goneShop은 만석이라 적지 않고 지금 못 가요로 적는다", () => {
    renderApp(<WalkMap {...baseProps} goneShop="H" />);
    expect(screen.getByText("달밤한식당 지금 못 가요")).toBeInTheDocument();
    expect(screen.queryByText(/만석/)).toBeNull();
  });

  it("openShops가 바뀌어도 길은 다시 그리지 않고 target이 바뀌면 다시 그린다", () => {
    renderApp(<Harness />);
    const route = screen.getByTestId("walk-route");
    act(() => update({ openShops: ["C"] }));
    expect(screen.getByTestId("walk-route")).toBe(route);
    act(() => update({ target: "H" }));
    expect(screen.getByTestId("walk-route")).not.toBe(route);
  });
});

describe("WalkMap 카카오맵", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_KAKAO_JS_KEY", "test-key");
  });

  it("스크립트가 실패하면 약도와 까닭 한 줄로 바뀐다", async () => {
    renderApp(<WalkMap {...baseProps} />);
    expect(sdkScript()?.src).toContain("appkey=test-key");
    act(() => {
      sdkScript()?.dispatchEvent(new Event("error"));
    });
    expect(await screen.findByText("카카오맵에 연결하지 못해 약도로 보여요")).toBeInTheDocument();
    expect(screen.getByText("가게 위치는 가상이에요")).toBeInTheDocument();
  });

  it("8초 안에 불러오지 못하면 약도로 바뀐다", async () => {
    vi.useFakeTimers();
    renderApp(<WalkMap {...baseProps} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    expect(screen.getByText("카카오맵에 연결하지 못해 약도로 보여요")).toBeInTheDocument();
  });

  it("StrictMode에서도 지도는 한 번만 만들고 SDK 스크립트도 한 번만 부른다", async () => {
    renderApp(
      <StrictMode>
        <WalkMap {...baseProps} />
      </StrictMode>,
    );
    const fake = installFakeKakao();
    act(() => {
      sdkScript()?.dispatchEvent(new Event("load"));
    });
    await waitFor(() => expect(fake.maps.length).toBeGreaterThan(0));
    expect(document.head.querySelectorAll("script[src*='dapi.kakao.com']")).toHaveLength(1);
    await screen.findByRole("button", { name: "전체 길" });
    const live = fake.overlays.filter((item) => item.setMap.mock.lastCall?.[0] !== null);
    expect(live).toHaveLength(2 + 2);
  });

  it("전체 길 버튼은 길 전체가 보이게 다시 맞추고, 언마운트하면 overlay를 치운다", async () => {
    const { user, unmount } = renderApp(<WalkMap {...baseProps} />);
    const fake = installFakeKakao();
    act(() => {
      sdkScript()?.dispatchEvent(new Event("load"));
    });
    const fit = await screen.findByRole("button", { name: "전체 길" });
    const map = fake.maps[fake.maps.length - 1];
    const before = map.setBounds.mock.calls.length;
    await user.click(fit);
    expect(map.setBounds.mock.calls.length).toBe(before + 1);
    expect(fake.overlays.length).toBeGreaterThan(0);
    unmount();
    for (const item of [...fake.overlays, ...fake.polylines]) {
      expect(item.setMap).toHaveBeenLastCalledWith(null);
    }
  });

  it("openShops만 바뀌면 길 선은 새로 만들지 않고 target이 바뀌면 새로 만든다", async () => {
    renderApp(<Harness />);
    const fake = installFakeKakao();
    act(() => {
      sdkScript()?.dispatchEvent(new Event("load"));
    });
    await screen.findByRole("button", { name: "전체 길" });
    const first = fake.polylines.length;
    expect(first).toBeGreaterThan(0);
    act(() => update({ openShops: ["C"] }));
    expect(fake.polylines.length).toBe(first);
    act(() => update({ target: "H" }));
    expect(fake.polylines.length).toBeGreaterThan(first);
  });

  it("아래 카드 높이가 바뀌면 길을 다시 맞춘다", async () => {
    const fake = installFakeKakao();
    function Sheet() {
      const [sheet, setSheet] = useState(240);
      useEffect(() => {
        update = (next) => void next;
        resize = setSheet;
      }, []);
      return (
        <SheetHeightContext.Provider value={sheet}>
          <WalkMap {...baseProps} />
        </SheetHeightContext.Provider>
      );
    }
    renderApp(<Sheet />);
    act(() => {
      sdkScript()?.dispatchEvent(new Event("load"));
    });
    await screen.findByRole("button", { name: "전체 길" });
    const map = fake.maps[fake.maps.length - 1];
    expect(map.setBounds.mock.lastCall?.[3]).toBe(240 + 58);

    act(() => resize(320));

    expect(map.setBounds.mock.lastCall?.[3]).toBe(320 + 58);
  });

  it("아래 카드 높이를 아직 모르면 280으로 맞춘다", async () => {
    const fake = installFakeKakao();
    renderApp(<WalkMap {...baseProps} />);
    act(() => {
      sdkScript()?.dispatchEvent(new Event("load"));
    });
    await screen.findByRole("button", { name: "전체 길" });
    const map = fake.maps[fake.maps.length - 1];
    expect(map.setBounds.mock.lastCall?.[3]).toBe(280 + 58);
  });
});
