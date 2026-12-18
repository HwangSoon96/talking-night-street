"use client";

import { Fragment, useEffect, useRef } from "react";
import { Icon } from "./Icon";
import styles from "./AlleySays.module.css";

export function AlleySays({
  title,
  sub,
  mark = false,
  focusOnChange = false,
}: {
  title: string;
  sub?: string;
  mark?: boolean;
  focusOnChange?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(title);

  useEffect(() => {
    if (focusOnChange && previous.current !== title) heading.current?.focus();
    previous.current = title;
  }, [title, focusOnChange]);

  return (
    <header className={styles.says}>
      {mark ? (
        <span className={styles.mark} aria-hidden="true">
          <Icon name="듣기" />
        </span>
      ) : null}
      <h1 ref={heading} tabIndex={-1} className={styles.title}>
        {title.split("\n").map((line, index) => (
          <Fragment key={`${index}-${line}`}>
            {index > 0 ? <br /> : null}
            {line}
          </Fragment>
        ))}
      </h1>
      {sub ? <p className={styles.sub}>{sub}</p> : null}
    </header>
  );
}
