import styles from "./guest.module.css";

export function Tiles({
  walkMin,
  meters,
  arrival,
}: {
  walkMin: number;
  meters: number;
  arrival: string;
}) {
  return (
    <dl className={styles.tiles}>
      <div data-speak>
        <dt>걷기</dt>
        <dd>{walkMin}분</dd>
      </div>
      <div data-speak>
        <dt>거리</dt>
        <dd>{meters}m</dd>
      </div>
      <div data-speak>
        <dt>도착</dt>
        <dd>{arrival}</dd>
      </div>
    </dl>
  );
}
