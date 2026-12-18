import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { server } from "@/mocks/node";
import { BASE, envelope, signedIn } from "@/tests/fixtures";
import { renderApp } from "@/tests/render";
import { useEpoch, useOwner } from "./queries";

function respondInOrder(path: string, epochs: number[]) {
  let calls = 0;
  server.use(
    http.get(`${BASE}${path}`, () => {
      const epoch = epochs[Math.min(calls, epochs.length - 1)];
      calls += 1;
      return HttpResponse.json(envelope({ marker: `epoch ${epoch}` }, epoch, 1));
    }),
  );
  return () => calls;
}

function EpochProbe({ seen }: { seen: string[] }) {
  const epoch = useEpoch("owner");
  const query = useOwner();
  seen.push(epoch);
  return (
    <div>
      <p data-testid="epoch">{epoch}</p>
      <button onClick={() => void query.refetch()}>다시 조회</button>
    </div>
  );
}

describe("useEpoch", () => {
  it("처음 첫 응답을 받아도 값이 바뀌지 않는다", async () => {
    const calls = respondInOrder("/owner", [1]);
    const seen: string[] = [];
    renderApp(<EpochProbe seen={seen} />, { session: signedIn });

    await waitFor(() => expect(calls()).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(new Set(seen)).toEqual(new Set(["sp1:"]));
  });

  it("처음 받은 epoch가 1이 아니어도 첫 응답에서는 바뀌지 않는다", async () => {
    const calls = respondInOrder("/owner", [3]);
    const seen: string[] = [];
    renderApp(<EpochProbe seen={seen} />, { session: signedIn });

    await waitFor(() => expect(calls()).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(new Set(seen)).toEqual(new Set(["sp1:"]));
  });

  it("epoch가 오르면 값이 바뀌어 화면을 새로 만들 수 있다", async () => {
    respondInOrder("/owner", [1, 2]);
    const seen: string[] = [];
    const { user } = renderApp(<EpochProbe seen={seen} />, { session: signedIn });
    await waitFor(() => expect(seen.length).toBeGreaterThan(1));
    expect(screen.getByTestId("epoch")).toHaveTextContent("sp1:");

    await user.click(screen.getByRole("button", { name: "다시 조회" }));

    await waitFor(() => expect(screen.getByTestId("epoch")).toHaveTextContent("sp1:2"));
  });

  it("세션이 없으면 공간 없이 빈 값이다", () => {
    const seen: string[] = [];
    renderApp(<EpochProbe seen={seen} />);

    expect(screen.getByTestId("epoch")).toHaveTextContent(/^:$/);
  });
});
