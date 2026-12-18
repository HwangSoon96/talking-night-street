import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AlleySays } from "./AlleySays";
import { Button } from "./Button";
import { ConfirmSheet } from "./ConfirmSheet";
import { Facts } from "./Facts";
import { Notice } from "./Notice";
import { QrCode } from "./QrCode";
import { RetryNotice } from "./RetryNotice";
import { Segmented } from "./Segmented";
import { Stepper } from "./Stepper";

describe("Button", () => {
  it("pending이면 disabled가 되고 진행 글을 보인다", () => {
    render(
      <Button pending pendingLabel="보내는 중이에요">
        보내기
      </Button>,
    );
    const button = screen.getByRole("button", { name: "보내는 중이에요" });
    expect(button).toBeDisabled();
    expect(screen.queryByText("보내기")).not.toBeInTheDocument();
  });

  it("pending이 아니면 누를 수 있다", async () => {
    const onClick = vi.fn<() => void>();
    render(<Button onClick={onClick}>보내기</Button>);
    await userEvent.click(screen.getByRole("button", { name: "보내기" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("pending 글을 따로 주지 않으면 기본 글을 보인다", () => {
    render(<Button pending>보내기</Button>);
    expect(screen.getByRole("button")).toHaveTextContent("잠시만요");
  });
});

describe("ConfirmSheet", () => {
  function Harness({ onConfirm }: { onConfirm: () => void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>마감</button>
        <ConfirmSheet
          open={open}
          onOpenChange={setOpen}
          title="오늘 영업을 끝낼까요?"
          body="끝낸 뒤에는 되돌릴 수 없어요."
          confirmLabel="영업 끝내기"
          cancelLabel="그만두기"
          onConfirm={onConfirm}
        />
      </>
    );
  }

  it("열리면 제목과 안내가 보이고 초점이 안쪽으로 들어온다", async () => {
    render(<Harness onConfirm={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "마감" }));
    const dialog = await screen.findByRole("dialog", { name: "오늘 영업을 끝낼까요?" });
    expect(dialog).toHaveTextContent("끝낸 뒤에는 되돌릴 수 없어요.");
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("처음 초점은 되돌릴 수 없는 버튼이 아니라 취소에 간다", async () => {
    render(<Harness onConfirm={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "마감" }));
    await screen.findByRole("dialog");
    expect(screen.getByRole("button", { name: "그만두기" })).toHaveFocus();
  });

  it("Esc를 누르면 닫히고 확인은 불리지 않는다", async () => {
    const onConfirm = vi.fn<() => void>();
    render(<Harness onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole("button", { name: "마감" }));
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("확인 버튼을 누르면 onConfirm이 불린다", async () => {
    const onConfirm = vi.fn<() => void>();
    render(<Harness onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole("button", { name: "마감" }));
    await userEvent.click(await screen.findByRole("button", { name: "영업 끝내기" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("pending이면 확인 버튼이 잠긴다", () => {
    render(
      <ConfirmSheet
        open
        onOpenChange={() => {}}
        title="t"
        body="b"
        confirmLabel="영업 끝내기"
        cancelLabel="그만두기"
        onConfirm={() => {}}
        pending
      />,
    );
    expect(screen.getByRole("button", { name: /잠시만요|보내는 중/ })).toBeDisabled();
  });
});

describe("Stepper", () => {
  function Harness({ min = 1, max = 3 }: { min?: number; max?: number }) {
    const [value, setValue] = useState(2);
    return (
      <Stepper label="새 손님" value={value} min={min} max={max} unit="팀" onChange={setValue} />
    );
  }

  it("눌러서 값을 바꾸고 단위를 함께 보인다", async () => {
    render(<Harness />);
    expect(screen.getByRole("group", { name: "새 손님" })).toHaveTextContent("2팀");
    await userEvent.click(screen.getByRole("button", { name: "새 손님 늘리기" }));
    expect(screen.getByRole("group", { name: "새 손님" })).toHaveTextContent("3팀");
  });

  it("최댓값에서는 늘리기가, 최솟값에서는 줄이기가 잠긴다", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "새 손님 늘리기" }));
    expect(screen.getByRole("button", { name: "새 손님 늘리기" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "새 손님 줄이기" }));
    await userEvent.click(screen.getByRole("button", { name: "새 손님 줄이기" }));
    expect(screen.getByRole("button", { name: "새 손님 줄이기" })).toBeDisabled();
    expect(screen.getByRole("group", { name: "새 손님" })).toHaveTextContent("1팀");
  });
});

describe("Segmented", () => {
  function Harness({ onChange = () => {} }: { onChange?: (value: string) => void }) {
    const [value, setValue] = useState("min");
    return (
      <Segmented
        label="마지막 주문"
        name="last"
        options={[
          { value: "min", label: "30분" },
          { value: "hour", label: "1시간" },
        ]}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    );
  }

  it("이름 붙은 라디오 묶음이고 현재 값이 선택되어 있다", () => {
    render(<Harness />);
    const group = screen.getByRole("radiogroup", { name: "마지막 주문" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "30분" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "1시간" })).not.toBeChecked();
  });

  it("누르거나 화살표로 고를 수 있다", async () => {
    const onChange = vi.fn<(value: string) => void>();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "1시간" }));
    expect(onChange).toHaveBeenLastCalledWith("hour");
    await userEvent.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenLastCalledWith("min");
  });
});

describe("QrCode", () => {
  it("이름이 붙은 그림으로 읽힌다", () => {
    render(<QrCode value="http://localhost:3000/guest?from=Y01" label="야장 안내 QR" />);
    const image = screen.getByRole("img", { name: "야장 안내 QR" });
    expect(image.querySelectorAll("path").length).toBeGreaterThan(0);
  });
});

describe("AlleySays", () => {
  it("제목을 h1로 보이고 줄바꿈을 나눈다", () => {
    render(<AlleySays title={"열 골목에\n네 집이 열려 있어요"} sub="8분만 걸으면 돼요" />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent("열 골목에");
    expect(heading).toHaveTextContent("네 집이 열려 있어요");
    expect(heading.querySelector("br")).not.toBeNull();
    expect(screen.getByText("8분만 걸으면 돼요")).toBeInTheDocument();
  });

  it("제목이 바뀌면 초점이 제목으로 옮겨 간다", () => {
    const { rerender } = render(<AlleySays title="처음" focusOnChange />);
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
    rerender(<AlleySays title="다음" focusOnChange />);
    expect(screen.getByRole("heading", { level: 1, name: "다음" })).toHaveFocus();
  });

  it("focusOnChange를 끄면 초점을 옮기지 않는다", () => {
    const { rerender } = render(<AlleySays title="처음" />);
    rerender(<AlleySays title="다음" />);
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
  });
});

describe("Facts, Notice, RetryNotice", () => {
  it("Facts는 이름과 값을 짝으로 보이고 초안이면 글로 알린다", () => {
    render(
      <Facts
        rows={[
          ["원가", "약 3천 원"],
          ["마지막 주문", "11시 30분"],
        ]}
        draft
      />,
    );
    expect(screen.getByText("원가")).toBeInTheDocument();
    expect(screen.getByText("약 3천 원")).toBeInTheDocument();
    expect(screen.getByText(/미리 보기/)).toBeInTheDocument();
  });

  it("Notice는 제목과 본문을 보인다", () => {
    render(<Notice tone="crowd" title="지금 손님이 많아요" body="조금 기다릴 수 있어요" />);
    expect(screen.getByRole("status")).toHaveTextContent("지금 손님이 많아요");
    expect(screen.getByRole("status")).toHaveTextContent("조금 기다릴 수 있어요");
  });

  it("RetryNotice는 알리고 다시 보내기를 누를 수 있다", async () => {
    const onRetry = vi.fn<() => void>();
    render(<RetryNotice message="전해지지 않았어요" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("전해지지 않았어요");
    await userEvent.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("RetryNotice는 다시 보내는 중에는 잠긴다", () => {
    render(<RetryNotice message="전해지지 않았어요" onRetry={() => {}} pending />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
