import type { Estimate } from "@/app/_shared/api/types";
import {
  AlleySays,
  Button,
  ButtonRow,
  Facts,
  ShopList,
  ShopRow,
  SignBoard,
  Small,
  Subhead,
  clockLabel,
  cueMark,
  josa,
  wonLabel,
  type FactRow,
} from "@/app/_shared/ui";
import type { Owner } from "@/app/_shared/api/types";
import { perkOf, type PledgeFormValues } from "./pledgeForm";
import { SAVED_PLEDGE_MARK } from "./savedPledgeMark";

export function draftRows(values: PledgeFormValues, estimate: Estimate | null): FactRow[] {
  const staff = values.staff === 0 ? "없음" : `${values.staff}명`;
  const rows: FactRow[] = [
    ["여는 조건", `${values.need}집 이상`],
    ["마지막 주문", `밤 ${clockLabel(values.lastOrder)}`],
    ["더 일할 직원", staff],
    ["그 밤 혜택", perkOf(values) ?? "없음"],
  ];
  return estimate ? [...rows, ["더 팔아야 할 금액", wonLabel(estimate.target)]] : rows;
}

export function LookLead() {
  return <AlleySays title={"이렇게\n저장할까요?"} sub="아직 저장하지 않았어요." />;
}

export function LookBody({
  owner,
  now,
  values,
  estimate,
}: {
  owner: Owner;
  now: string;
  values: PledgeFormValues;
  estimate: Estimate | null;
}) {
  const perk = perkOf(values);
  return (
    <>
      <Facts draft rows={draftRows(values, estimate)} />
      <Subhead>손님에게 보일 모습</Subhead>
      <ShopList tone="draft">
        <ShopRow
          hideConfirmed
          onSelect={() => undefined}
          item={{
            id: owner.shop.id,
            name: owner.shop.name,
            kind: owner.shop.kind,
            dalbit_voucher: owner.shop.dalbit_voucher,
            perk: perk ?? owner.shop.tags[0] ?? null,
            last_order: values.lastOrder,
            confirmed_at: now,
            margin_min: 0,
          }}
        />
      </ShopList>
    </>
  );
}

export function SavedLead({ values }: { values: PledgeFormValues }) {
  const perk = perkOf(values);
  return (
    <>
      <AlleySays
        title={"저장했어요.\n수요일 밤 9시에 정해져요"}
        sub="정해지면 이 화면에서 볼 수 있어요. 지금은 하실 일이 없어요."
        spokenSub
      />
      <SignBoard
        tone="kept"
        title="사장님의 약속"
        value={`${values.need}집 이상`}
        lit={false}
        foot={
          <>
            함께 열면 {clockLabel(values.lastOrder)}까지 주문받고
            <br />
            {perk ? `${josa(perk, "을", "를")} 드려요` : "자정에 닫아요"}
          </>
        }
      />
    </>
  );
}

export function SavedBody() {
  return (
    <>
      <Small>다른 가게의 조건은 서로 보이지 않아요.</Small>
      <Small>저장은 예약이 아니에요. 수요일 밤 9시 전에는 바꿀 수 있어요.</Small>
    </>
  );
}

export function SavedDock({ onRevise }: { onRevise: () => void }) {
  return (
    <Button {...SAVED_PLEDGE_MARK} onClick={onRevise}>
      조건 바꾸기
    </Button>
  );
}

export function LookDock({
  onBack,
  onSave,
  saving,
}: {
  onBack: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <ButtonRow weights="wide-last">
      <Button onClick={onBack} disabled={saving}>
        고치기
      </Button>
      <Button
        {...cueMark("save")}
        variant="main"
        pending={saving}
        pendingLabel="저장하고 있어요"
        onClick={onSave}
      >
        저장할게요
      </Button>
    </ButtonRow>
  );
}
