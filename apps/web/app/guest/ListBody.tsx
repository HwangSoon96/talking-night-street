"use client";

import type { ReactNode } from "react";
import type { Item } from "@/app/_shared/api/types";
import { AlleySays, MyWords, ShopList, ShopRow } from "@/app/_shared/ui";
import { EXAMPLE_WISH } from "./copy";
import type { ListingView, WishChip } from "./listingView";
import styles from "./guest.module.css";

function WishChips({ chips, onDrop }: { chips: WishChip[]; onDrop: (chip: WishChip) => void }) {
  if (chips.length === 0) return null;
  return (
    <div className={styles.chips} role="group" aria-label="알아들은 말. 누르면 지워요">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          className={styles.chip}
          aria-label={`${chip.label} 지우기`}
          onClick={() => onDrop(chip)}
        >
          {chip.label}
          <span aria-hidden="true">×</span>
        </button>
      ))}
    </div>
  );
}

function Shops({ items, onSelect }: { items: Item[]; onSelect: (shopId: string) => void }) {
  if (items.length === 0) return null;
  return (
    <ShopList>
      {items.map((item) => (
        <ShopRow key={item.id} item={item} onSelect={() => onSelect(item.id)} />
      ))}
    </ShopList>
  );
}

export function ListBody({
  view,
  notices,
  showExample,
  onSelect,
  onDropChip,
  onExample,
}: {
  view: ListingView;
  notices: ReactNode;
  showExample: boolean;
  onSelect: (shopId: string) => void;
  onDropChip: (chip: WishChip) => void;
  onExample: () => void;
}) {
  return (
    <>
      {notices}
      {view.me ? <MyWords>{view.me}</MyWords> : null}
      <AlleySays mark title={view.title} sub={view.sub ?? undefined} focusOnChange />
      <WishChips chips={view.chips} onDrop={onDropChip} />
      <Shops items={view.hits} onSelect={onSelect} />
      {view.restHeading ? <h2 className={styles.restHeading}>{view.restHeading}</h2> : null}
      <Shops items={view.rest} onSelect={onSelect} />
      {showExample ? (
        <button type="button" className={styles.example} onClick={onExample}>
          “{EXAMPLE_WISH}”<small>이렇게 말씀하셔도 돼요</small>
        </button>
      ) : null}
      {view.footnote ? <p className={styles.small}>{view.footnote}</p> : null}
      <p className={styles.small}>
        상품권은 달빛상품권을 쓸 수 있는 집이에요. 가게와 혼잡도는 시연용 가상 자료예요.
      </p>
    </>
  );
}
