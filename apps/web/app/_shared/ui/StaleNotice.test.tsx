import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StaleNotice } from "./StaleNotice";

describe("StaleNotice", () => {
  it("조회가 실패하는 동안 마지막으로 확인한 시각을 알린다", () => {
    render(<StaleNotice failing at="2026-12-25T23:30:00+09:00" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "인터넷이 끊겨 11시 30분에 확인한 내용이에요. 이어지면 새로 보여 드릴게요",
    );
  });

  it("실패하지 않으면 아무것도 그리지 않는다", () => {
    const { container } = render(<StaleNotice failing={false} at="2026-12-25T23:30:00+09:00" />);

    expect(container).toBeEmptyDOMElement();
  });
});
