import Link from "next/link";
import { useState } from "react";
import { AlleySays } from "@/app/_shared/ui";
import { GUEST_FROM } from "./JoinQr";
import styles from "./Answers.module.css";

const LINKS = [
  { href: `/guest?from=${GUEST_FROM}`, label: "2차 갈 데 찾고 있어요" },
  { href: "/owner", label: "저 여기서 가게 해요" },
  { href: "/office", label: "상인회에서 왔어요" },
];

export function Answers() {
  const [explaining, setExplaining] = useState(false);
  return (
    <div>
      <AlleySays
        mark
        title={"안녕하세요,\n저 화양사거리 골목이에요"}
        sub="오늘은 어떻게 오셨어요?"
      />
      <ul className={styles.answers}>
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className={styles.reply}>
              {link.label}
            </Link>
          </li>
        ))}
        <li>
          <button
            type="button"
            className={`${styles.reply} ${styles.alt}`}
            aria-expanded={explaining}
            onClick={() => setExplaining(true)}
          >
            골목이 말을 해요?
          </button>
        </li>
      </ul>
      {explaining ? (
        <p role="status" className={styles.explain}>
          네, 네 집 사장님이 알려 준 것만 말해요. 문을 열면 사장님이 직접 눌러서 알려 주세요. 저는
          그걸 모아 전해 드려요.
        </p>
      ) : null}
    </div>
  );
}
