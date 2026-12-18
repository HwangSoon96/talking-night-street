import { API_MODE } from "@/app/_shared/api/client";
import styles from "./Footnote.module.css";

const MODE_NOTE =
  API_MODE === "mock"
    ? "서버 없이 가상 자료로 움직여요. 다른 휴대폰과는 이어지지 않아요"
    : "QR을 찍으면 다른 휴대폰도 같은 밤에 이어져요";

export function Footnote() {
  return (
    <div className={styles.notes}>
      <p>{MODE_NOTE}</p>
      <p role="note">
        출처: 가게와 숫자는 가상 자료예요. 공공데이터는 서울특별시·KT 자료예요. 지도 © OpenStreetMap
        contributors. 아이콘 Phosphor Icons(MIT).
      </p>
    </div>
  );
}
