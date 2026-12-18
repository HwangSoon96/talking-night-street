import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tabs } from "./Tabs";

function withOfficeStyles() {
  const style = document.createElement("style");
  style.textContent = readFileSync(join(process.cwd(), "app/office/office.module.css"), "utf8");
  document.head.append(style);
  return () => style.remove();
}

describe("상인회 탭", () => {
  it("탭 세 개를 테두리가 있는 한 묶음으로 보이고 눌린 탭을 표시한다", () => {
    const removeStyles = withOfficeStyles();
    render(<Tabs current="live" onSelect={() => undefined} />);
    const group = screen.getByRole("group", { name: "볼 화면 고르기" });
    const style = getComputedStyle(group);

    expect(screen.getAllByRole("button")).toHaveLength(3);
    expect(style.display).toBe("flex");
    expect(screen.getByRole("button", { name: "금요일 밤, 영업 중" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    removeStyles();
  });
});
