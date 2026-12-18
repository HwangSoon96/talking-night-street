"use client";

import { useEffect, useRef, type ReactNode, type Ref } from "react";
import type { Item } from "@/app/_shared/api/types";
import { AlleySays, ClosedRow, MyWords, ShopList, ShopRow, Small, Subhead } from "@/app/_shared/ui";
import { EXAMPLE_WISH } from "./copy";
import type { Listing, ListingView, WishChip } from "./listingView";
import styles from "./guest.module.css";

const INSTEAD_NOTE = "대신 여기는 어떠세요?";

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
  focusId,
  insteadId,
  foundRow,
  onSelect,
}: {
  items: Item[];
  leaving: Record<string, string>;
  focusId?: string | null;
  insteadId?: string | null;
  foundRow: Ref<HTMLButtonElement>;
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
          found={item.id === focusId}
          rowRef={item.id === focusId ? foundRow : undefined}
          note={item.id === insteadId ? INSTEAD_NOTE : undefined}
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
      <AlleySays
        mark
        title={view.title}
        sub={view.sub ?? undefined}
        focusOnChange={!view.focusId}
      />
      <p role="status" className={styles.visuallyHidden}>
        {view.focusId ? view.title : ""}
      </p>
    </>
  );
}

export function ListMain({
  view,
  listing,
  leaving,
  showExample,
  onSelect,
  onDropChip,
  onExample,
}: {
  view: ListingView;
  listing: Listing;
  leaving: Record<string, string>;
  showExample: boolean;
  onSelect: (shopId: string) => void;
  onDropChip: (chip: WishChip) => void;
  onExample: () => void;
}) {
  const foundRow = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (listing.source !== "wish" || !foundRow.current) return;
    foundRow.current.focus({ preventScroll: true });
    foundRow.current.scrollIntoView({ block: "nearest" });
  }, [listing]);

  const rowProps = {
    leaving,
    focusId: view.focusId,
    insteadId: view.insteadId,
    foundRow,
    onSelect,
  };
  return (
    <>
      <WishChips chips={view.chips} onDrop={onDropChip} />
      <Shops items={view.hits} {...rowProps} />
      {view.restHeading ? <Subhead>{view.restHeading}</Subhead> : null}
      <Shops items={view.rest} {...rowProps} />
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
      <Small>상품권은 달빛상품권을 쓸 수 있는 집이에요.</Small>
    </>
  );
}
