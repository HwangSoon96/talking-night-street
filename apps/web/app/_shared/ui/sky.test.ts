import { describe, expect, it } from "vitest";
import { contrast, skyColors, skyTimeOf, skyVars, type SkyTime, type Weather } from "./sky";

const TIMES: SkyTime[] = ["day", "dusk", "night"];
const WEATHERS: Weather[] = ["sun", "cloud", "rain", "snow"];

describe("skyVars 글자 대비", () => {
  for (const time of TIMES) {
    for (const weather of WEATHERS) {
      for (const light of [false, true]) {
        it(`${time} ${weather} ${light ? "밝게" : "어둡게"}: 글자색과 배경색이 7:1 이상이다`, () => {
          const colors = skyColors(time, weather, light);
          for (const stop of colors.stops)
            expect(contrast(colors.ink, stop)).toBeGreaterThanOrEqual(7);
          expect(contrast(colors.cardInk, colors.solid)).toBeGreaterThanOrEqual(7);
          expect(contrast(colors.buttonInk, colors.buttonFill)).toBeGreaterThanOrEqual(7);
        });
      }
    }
  }

  it("화면이 쓰는 CSS 변수를 모두 돌려준다", () => {
    const vars = skyVars("night", "sun") as Record<string, string>;
    for (const name of [
      "--bloom",
      "--base",
      "--glass",
      "--ink",
      "--card",
      "--cardInk",
      "--btn",
      "--btnInk",
      "--lit",
      "--litInk",
      "--dim",
    ]) {
      expect(vars[name]).toBeTruthy();
    }
  });

  it("밝게 보기는 밤에만 색을 바꾼다", () => {
    expect(skyVars("day", "sun", true)).toEqual(skyVars("day", "sun", false));
    expect(skyVars("night", "sun", true)).not.toEqual(skyVars("night", "sun", false));
  });
});

describe("skyTimeOf", () => {
  it("서울 시각 6시부터 17시 전까지 낮이다", () => {
    expect(skyTimeOf("2026-12-18T21:00:00Z")).toBe("day");
    expect(skyTimeOf("2026-12-19T07:59:00Z")).toBe("day");
  });

  it("17시부터 20시 전까지 해질녘이다", () => {
    expect(skyTimeOf("2026-12-19T08:00:00Z")).toBe("dusk");
    expect(skyTimeOf("2026-12-19T10:59:00Z")).toBe("dusk");
  });

  it("그 밖의 시각은 밤이다", () => {
    expect(skyTimeOf("2026-12-19T11:00:00Z")).toBe("night");
    expect(skyTimeOf("2026-12-18T20:59:00Z")).toBe("night");
    expect(skyTimeOf("2026-12-19T14:31:00Z")).toBe("night");
  });
});
