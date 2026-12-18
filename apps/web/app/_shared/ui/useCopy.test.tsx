import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef } from "react";
import { useCopy } from "./useCopy";

function CopyProbe({ text }: { text: string }) {
  const { notice, copy, clear } = useCopy();
  const address = useRef<HTMLElement>(null);
  return (
    <div>
      <code ref={address}>{text}</code>
      <button type="button" onClick={() => void copy(text, address.current)}>
        복사
      </button>
      <button type="button" onClick={clear}>
        알림 지우기
      </button>
      <p role="status">{notice}</p>
    </div>
  );
}

describe("useCopy", () => {
  it("복사가 되면 복사했다고 알린다", async () => {
    const user = userEvent.setup();
    render(<CopyProbe text="http://localhost/guest?from=Y01" />);

    await user.click(screen.getByRole("button", { name: "복사" }));

    expect(await screen.findByText("복사했어요")).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe("http://localhost/guest?from=Y01");
  });

  it("복사가 막히면 주소를 선택하고 길게 눌러 복사하라고 알린다", async () => {
    const user = userEvent.setup();
    render(<CopyProbe text="http://localhost/guest?from=Y01" />);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));

    await user.click(screen.getByRole("button", { name: "복사" }));

    expect(await screen.findByText("주소를 길게 눌러 복사하세요")).toBeInTheDocument();
    expect(window.getSelection()?.toString()).toBe("http://localhost/guest?from=Y01");
  });

  it("클립보드 기능이 아예 없어도 길게 눌러 복사하라고 알린다", async () => {
    const user = userEvent.setup();
    render(<CopyProbe text="http://localhost/owner" />);
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue(undefined as unknown as Clipboard);

    await user.click(screen.getByRole("button", { name: "복사" }));

    expect(await screen.findByText("주소를 길게 눌러 복사하세요")).toBeInTheDocument();
  });

  it("clear를 부르면 알림이 사라진다", async () => {
    const user = userEvent.setup();
    render(<CopyProbe text="http://localhost/owner" />);
    await user.click(screen.getByRole("button", { name: "복사" }));
    await screen.findByText("복사했어요");

    await user.click(screen.getByRole("button", { name: "알림 지우기" }));

    expect(screen.queryByText("복사했어요")).not.toBeInTheDocument();
  });
});
