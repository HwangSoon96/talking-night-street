import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Item } from "@/app/_shared/api/types";
import { ShopLane } from "./ShopLane";
import { ShopList, ShopRow } from "./ShopRow";
import { ShopWindow } from "./ShopWindow";
import { SignBoard } from "./SignBoard";

const noodle: Item = {
  id: "N",
  name: "밤골국수",
  kind: "noodle",
  dalbit_voucher: true,
  perk: "음료 1잔",
  last_order: "23:40",
  confirmed_at: "2026-12-19T01:30:00Z",
  margin_min: 12,
};

describe("ShopWindow", () => {
  it("켜진 창은 글로도 켜짐이라고 알린다", () => {
    render(<ShopWindow kind="korean" lit />);
    expect(screen.getByRole("img", { name: "한식 켜짐" })).toBeInTheDocument();
  });

  it("꺼진 창은 꺼짐이라고 알린다", () => {
    render(<ShopWindow kind="cafe" lit={false} />);
    expect(screen.getByRole("img", { name: "카페 꺼짐" })).toBeInTheDocument();
  });
});

describe("ShopRow", () => {
  it("이름, 상품권, 혜택, 마지막 주문, 확인 시각을 한 줄에 적는다", () => {
    render(
      <ShopList>
        <ShopRow item={noodle} onSelect={() => {}} />
      </ShopList>,
    );
    const row = screen.getByRole("button", { name: /밤골국수/ });
    expect(within(row).getByText("국수")).toBeInTheDocument();
    expect(row).toHaveTextContent("상품권");
    expect(row).toHaveTextContent("음료 1잔");
    expect(row).toHaveTextContent("주문 11:40까지");
    expect(row).toHaveTextContent("10시 30분 확인");
  });

  it("누르면 고른 가게를 알린다", async () => {
    const onSelect = vi.fn<() => void>();
    render(
      <ShopList>
        <ShopRow item={noodle} onSelect={onSelect} />
      </ShopList>,
    );
    await userEvent.click(screen.getByRole("button", { name: /밤골국수/ }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("방금 막힌 가게는 마지막 주문 대신 사유를 적고 보조 문구를 보인다", () => {
    render(
      <ShopList>
        <ShopRow item={noodle} onSelect={() => {}} leaving="방금 만석" note="8분 걸어서 가요" />
      </ShopList>,
    );
    const row = screen.getByRole("button", { name: /밤골국수/ });
    expect(row).toHaveTextContent("방금 만석");
    expect(row).toHaveTextContent("8분 걸어서 가요");
    expect(row).not.toHaveTextContent("주문 11:40까지");
  });

  it("상품권이 없으면 상품권 표시를 하지 않는다", () => {
    render(
      <ShopList>
        <ShopRow item={{ ...noodle, dalbit_voucher: false }} onSelect={() => {}} />
      </ShopList>,
    );
    expect(screen.getByRole("button")).not.toHaveTextContent("상품권");
  });
});

describe("ShopLane", () => {
  it("가게마다 켜짐과 꺼짐을 글로 적는다", () => {
    render(
      <ShopLane
        shops={[
          { id: "N", name: "밤골국수", kind: "noodle", lit: true },
          { id: "H", name: "달밤한식당", kind: "korean", lit: false },
        ]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("밤골국수");
    expect(items[0]).toHaveTextContent("켜짐");
    expect(items[1]).toHaveTextContent("달밤한식당");
    expect(items[1]).toHaveTextContent("꺼짐");
  });

  it("상태 글이 있으면 켜짐과 꺼짐 대신 적는다", () => {
    render(
      <ShopLane
        shops={[{ id: "H", name: "달밤한식당", kind: "korean", lit: false, status: "탐색 중" }]}
      />,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("탐색 중");
    expect(screen.getByRole("listitem")).not.toHaveTextContent("꺼짐");
  });

  it("라벨이 있으면 함께 적는다", () => {
    render(
      <ShopLane
        shops={[{ id: "H", name: "달밤한식당", kind: "korean", lit: true, label: "내 가게" }]}
      />,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("내 가게");
  });
});

describe("SignBoard", () => {
  it("켜진 간판은 제목, 값, 켜짐 글을 함께 보인다", () => {
    render(<SignBoard title="손님 받는 중" value="59분" lit foot="2팀이 오고 있어요" />);
    expect(screen.getByText("손님 받는 중")).toBeInTheDocument();
    expect(screen.getByText("59분")).toBeInTheDocument();
    expect(screen.getByText("2팀이 오고 있어요")).toBeInTheDocument();
    expect(screen.getByText("켜짐")).toBeInTheDocument();
  });

  it("꺼진 간판은 꺼짐 글을 보인다", () => {
    render(<SignBoard title="쉬는 중" value="-" lit={false} />);
    expect(screen.getByText("꺼짐")).toBeInTheDocument();
  });
});
