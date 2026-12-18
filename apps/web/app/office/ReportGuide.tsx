import styles from "./office.module.css";

const GUIDE = [
  {
    term: "무엇이 담겼나요",
    text: "함께 연 밤에 손님을 놓친 가게와 이어받은 가게, 약속을 지킨 가게, 골목 매출 합계가 담겨요.",
  },
  {
    term: "어디서 나왔나요",
    text: "손님이 찾은 음식과 길 찾기, 가게 QR, 사장님이 누른 버튼과 고른 매출 구간을 모았어요. 지금은 시연하려고 만든 가상 기록이에요.",
  },
  {
    term: "왜 중요한가요",
    text: "사장님은 자기 가게를 나간 손님이 어디로 갔는지 알기 어려워요. 골목의 기록을 모으면 다음 밤에 어떤 가게를 더 부를지 정할 수 있어요.",
  },
];

export function ReportGuide() {
  return (
    <section className={styles.guide} aria-labelledby="guide-title">
      <h2 id="guide-title">이 보고서는 왜 보나요</h2>
      <dl>
        {GUIDE.map(({ term, text }) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
