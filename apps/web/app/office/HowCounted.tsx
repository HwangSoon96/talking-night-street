import { Fold } from "./Fold";
import { MIN_SHOPS_FOR_SHOP_COUNTS } from "./metrics";
import styles from "./office.module.css";
import { Tag } from "./Tag";

export function HowCounted() {
  return (
    <section className={styles.sec}>
      <Fold summary="이렇게 세었어요">
        <ul className={styles.how}>
          <li>
            휴대폰 한 대를 손님 한 팀으로 어림해요. 같은 휴대폰이 같은 음식을 여러 번 찾아도
            하룻밤에 한 번만 세요.
          </li>
          <li>
            골목의 길 찾기와 도착은 휴대폰마다 한 번만 세요. 한 휴대폰이 두 가게에 가면 가게별로는
            한 번씩 적혀서, 가게별 도착을 더한 수가 골목 도착보다 클 수 있어요.
          </li>
          <li>
            놓친 손님은 고른 가게가 만석이나 마감이 됐는데 같은 음식을 파는 다른 가게가 없을 때
            세요.
          </li>
          <li>
            도착은 가게 QR을 찍은 손님이에요. 예약도 결제도 아니에요. QR을 찍지 않은 손님은 빠져요.
          </li>
          <li>
            안내가 없어도 왔을 손님이 섞여 있어요. 이 기록만으로 손님이나 매출이 늘었다고 말할 수
            없어요.
          </li>
          <li>
            0은 세었는데 없었다는 뜻이에요. 아직 자료가 없으면 숫자 대신 “자료 없음”이라고 적어요.
          </li>
          <li>함께 연 가게가 {MIN_SHOPS_FOR_SHOP_COUNTS}곳보다 적으면 가게별 도착은 숨겨요.</li>
          <li>
            가게마다 쓴 비용과 매출은 그 사장님만 봐요. 매출 합계는 {MIN_SHOPS_FOR_SHOP_COUNTS}곳
            이상 적었을 때만 보여 드려요.
          </li>
        </ul>
      </Fold>
      <footer className={styles.foot}>
        <p>
          <Tag kind="fake" /> 가게, 손님, 매출, 혼잡도는 보여 드리기 위한 예시예요. 실제로 운영한
          결과가 아니에요.
        </p>
        <p>
          <Tag kind="public" /> 서울 열린데이터광장의 행정동별 지하철 승차 자료를 팀이 계산했어요.
          기간은 2026년 11월 29일까지 8주예요.
        </p>
      </footer>
    </section>
  );
}
