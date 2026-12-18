import { expect, test, type BrowserContext, type Page } from "@playwright/test";

async function openConsole(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "2차 갈 데 찾고 있어요" })).toBeVisible();
  const fold = page.getByText("시연 조작판 열기");
  if (await fold.isVisible()) await fold.click();
  await page.getByRole("button", { name: "시연 시작하기" }).click();
  await expect(page.getByRole("button", { name: "함께 열기 확정하기" })).toBeVisible();
  return page;
}

async function pledgeThreeShops(owner: Page) {
  await owner.goto("/owner");
  await owner.getByRole("button", { name: "네, 계산해 주세요" }).click();
  await expect(owner.getByText("(36,088원)")).toBeVisible();
  await owner.getByRole("button", { name: "함께 열 집 줄이기" }).click();
  await owner.getByRole("button", { name: "3집 이상이면 열게요" }).click();
  await owner.getByRole("button", { name: "저장할게요" }).click();
  await expect(owner.getByText("저장했어요. 수요일 밤 9시에 정해져요")).toBeVisible();
}

async function runNight(host: Page, owner: Page, guest: Page) {
  await pledgeThreeShops(owner);
  await host.getByRole("button", { name: "함께 열기 확정하기" }).click();
  await host.getByRole("button", { name: "영업 시작하기" }).click();
  await host.getByRole("button", { name: /야장 붐빔/ }).click();

  await owner.bringToFront();
  await owner.getByRole("button", { name: "열었어요" }).click();
  await expect(owner.getByRole("heading", { name: "손님 받는 중" })).toBeVisible();

  await guest.bringToFront();
  await guest.goto("/guest?from=Y01");
  await expect(guest.getByText("야장 쪽에 사람이 많아요")).toBeVisible();
  await guest.getByRole("button", { name: /술 마시고 따뜻한 국물/ }).click();
  await expect(guest.getByRole("button", { name: "분식 빼고 지우기" })).toBeVisible();
  await guest.getByRole("button", { name: /달밤한식당/ }).click();
  await expect(guest).toHaveURL(/shop=H/);

  await owner.bringToFront();
  await owner.getByRole("button", { name: "만석이에요" }).click();
  await expect(owner.getByRole("heading", { name: "간판을 껐어요" })).toBeVisible();

  await guest.bringToFront();
  await expect(guest.getByRole("heading", { name: "밤골국수도 볼까요?" })).toBeVisible({
    timeout: 15_000,
  });
  await guest.getByRole("button", { name: "밤골국수 보기" }).click();
  await expect(guest.getByRole("button", { name: /골목분식점/ })).toHaveCount(0);
  await guest.getByRole("button", { name: /밤골국수/ }).click();

  const route = guest.getByRole("link", { name: "길 찾기" });
  await expect(route).toHaveAttribute("href", /map\.kakao\.com\/link\/by\/walk/);
  await guest.context().route("https://map.kakao.com/**", (request) => request.abort());
  const popup = guest.waitForEvent("popup");
  await route.click();
  await (await popup).close();

  await guest.goto("/v/qr-N");
  await expect(guest.getByRole("heading", { name: "잘 오셨어요" })).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole("heading", { name: "이미 확인됐어요" })).toBeVisible();

  await host.bringToFront();
  await host.getByRole("button", { name: "밤 끝내기" }).click();
  await expect(host.getByText("밤이 끝났어요. 처음부터 다시 할 수 있어요.")).toBeVisible();
}

test("ABC-01 T0부터 T7까지 초기화하고 두 번 반복한다", async ({ context }) => {
  test.setTimeout(120_000);
  const host = await openConsole(context);
  const owner = await context.newPage();
  const guest = await context.newPage();
  const office = await context.newPage();

  for (const round of [1, 2]) {
    await test.step(`${round}회차`, async () => {
      await runNight(host, owner, guest);
      await office.bringToFront();
      await office.goto("/office");
      await expect(
        office.getByRole("heading", { name: "달밤한식당이 놓친 손님을 밤골국수가 이어받았어요" }),
      ).toBeVisible();
      await expect(office.getByText("1팀 중 1팀", { exact: true })).toBeVisible();
      await host.bringToFront();
      await host.getByRole("button", { name: "처음부터 다시" }).click();
      await host.getByRole("button", { name: "처음부터 하기" }).click();
      await expect(host.getByRole("button", { name: "함께 열기 확정하기" })).toBeVisible();

      await office.bringToFront();
      await office.goto("/office");
      await office
        .getByRole("combobox", { name: "보고서 고르기" })
        .selectOption({ label: `12월 25일 금요일 밤, ${round}회차` });
      await expect(office.getByTestId("report-period")).toHaveText(
        `12월 25일 금요일 밤, ${round}회차`,
      );
      await expect(office.getByText("1팀 중 1팀", { exact: true })).toBeVisible();
      await host.bringToFront();
    });
  }
});

test("화면은 375px에서 가로로 넘치지 않는다", async ({ context }) => {
  const host = await openConsole(context);
  for (const path of ["/", "/owner", "/guest?from=Y01", "/v/N", "/office"]) {
    await host.goto(path);
    await expect(host.locator("h1").first()).toBeVisible();
    const overflow = await host.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("인터넷이 끊겨도 가상 자료로 시연이 이어진다", async ({ context }) => {
  const host = await openConsole(context);
  const guest = await context.newPage();
  await guest.goto("/guest?from=Y01");
  await expect(guest.getByRole("heading", { name: /함께 열지 정하고 있어요/ })).toBeVisible();
  await context.setOffline(true);
  await host.bringToFront();
  await host.getByRole("button", { name: "함께 열기 확정하기" }).click();
  await expect(host.getByRole("button", { name: "영업 시작하기" })).toBeVisible();
});
