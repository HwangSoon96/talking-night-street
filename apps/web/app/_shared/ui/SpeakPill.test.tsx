import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SpeakPill } from "./SpeakPill";

type Utter = {
  text: string;
  lang: string;
  rate: number;
  onstart?: () => void;
  onend?: () => void;
  onerror?: () => void;
};

function installSpeech() {
  const spoken: Utter[] = [];
  const synth = {
    cancel: vi.fn<() => void>(),
    speak: vi.fn<(utterance: Utter) => number>((utterance) => spoken.push(utterance)),
  };
  vi.stubGlobal("speechSynthesis", synth);
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      lang = "";
      rate = 1;
      constructor(public text: string) {}
    },
  );
  return { spoken, synth };
}

function Screen() {
  return (
    <div data-screen="guest">
      <main>
        <h1>잘 오셨어요</h1>
      </main>
      <SpeakPill resetKey="a" />
    </div>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, "speechSynthesis");
});

describe("듣기 알약", () => {
  it("음성 합성이 없으면 보이지 않는다", () => {
    render(<Screen />);
    expect(screen.queryByRole("button", { name: "듣기" })).not.toBeInTheDocument();
  });

  it("누르면 화면 글을 한국어로 읽고 그만으로 바뀌며 끝나면 듣기로 돌아온다", async () => {
    const { spoken } = installSpeech();
    const user = userEvent.setup();
    render(<Screen />);
    await user.click(screen.getByRole("button", { name: "듣기" }));
    expect(spoken[0].text).toContain("잘 오셨어요");
    expect(spoken[0].lang).toBe("ko-KR");
    expect(screen.getByRole("button", { name: "그만" })).toBeInTheDocument();
    act(() => {
      spoken[0].onstart?.();
      spoken[0].onend?.();
    });
    expect(screen.getByRole("button", { name: "듣기" })).toBeInTheDocument();
  });

  it("소리가 시작되지 못하고 끝나면 소리 없음을 잠시 보인다", async () => {
    const { spoken } = installSpeech();
    const user = userEvent.setup();
    render(<Screen />);
    await user.click(screen.getByRole("button", { name: "듣기" }));
    act(() => spoken[0].onerror?.());
    expect(screen.getByRole("button", { name: "소리 없음" })).toBeInTheDocument();
  });
});
