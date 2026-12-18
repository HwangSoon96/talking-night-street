"use client";

import type { ReactNode } from "react";
import type { Item } from "@/app/_shared/api/types";
import { AlleySays, ClosedRow, MyWords, ShopList, ShopRow, Small, Subhead } from "@/app/_shared/ui";
import { EXAMPLE_WISH } from "./copy";
import type { ListingView, WishChip } from "./listingView";
import styles from "./guest.module.css";

function CutIcon() {
  return (
    <svg
      viewBox="0 0 256 256"
      fill="none"
      stroke="currentColor"
      strokeWidth={22}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M64 64l128 128M192 64L64 192" />
    </svg>
  );
}

function WishChips({ chips, onDrop }: { chips: WishChip[]; onDrop: (chip: WishChip) => void }) {
  if (chips.length === 0) return null;
  return (
    <div className={styles.chips} role="group" aria-label="알아들은 말. 누르면 지워요" data-knew>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          className={styles.chip}
          aria-label={`${chip.label} 지우기`}
          onClick={() => onDrop(chip)}
        >
          {chip.label}
          <CutIcon />
        </button>
      ))}
    </div>
  );
}

function Shops({
  items,
  leaving,
  onSelect,
}: {
  items: Item[];
  leaving: Record<string, string>;
  onSelect: (shopId: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <ShopList>
      {items.map((item) => (
        <ShopRow
          key={item.id}
          item={item}
          leaving={leaving[item.id]}
          onSelect={() => onSelect(item.id)}
        />
      ))}
    </ShopList>
  );
}

export function ListLead({ view, notices }: { view: ListingView; notices: ReactNode }) {
  return (
    <>
      {notices}
      {view.me ? <MyWords>{view.me}</MyWords> : null}
      <AlleySays mark title={view.title} sub={view.sub ?? undefined} focusOnChange />
    </>
  );
}

export function ListMain({
  view,
  leaving,
  showExample,
  onSelect,
  onDropChip,
  onExample,
}: {
  view: ListingView;
  leaving: Record<string, string>;
  showExample: boolean;
  onSelect: (shopId: string) => void;
  onDropChip: (chip: WishChip) => void;
  onExample: () => void;
}) {
  return (
    <>
      <WishChips chips={view.chips} onDrop={onDropChip} />
      <Shops items={view.hits} leaving={leaving} onSelect={onSelect} />
      {view.restHeading ? <Subhead>{view.restHeading}</Subhead> : null}
      <Shops items={view.rest} leaving={leaving} onSelect={onSelect} />
      {view.closed ? (
        <ShopList tone="shut">
          <ClosedRow
            kind={view.closed.kind}
            name={view.closed.name}
            note="지금은 갈 수 없어요"
            status={view.closed.status}
          />
        </ShopList>
      ) : null}
      {view.footnote ? <Small>{view.footnote}</Small> : null}
      {showExample ? (
        <button type="button" className={styles.example} onClick={onExample}>
          “{EXAMPLE_WISH}”<small>이렇게 말씀하셔도 돼요</small>
        </button>
      ) : null}
      <Small>
        상품권은 달빛상품권을 쓸 수 있는 집이에요. 가게와 혼잡도는 시연용 가상 자료예요.
      </Small>
    </>
  );
}
