import { useEffect, useRef, type CSSProperties } from "react";
import { SCENES, type SceneId } from "./scenes";
import styles from "./SceneRibbon.module.css";

const WHENS = [...new Set(SCENES.map((scene) => scene.when))].map((when) => ({
  when,
  first: SCENES.findIndex((scene) => scene.when === when),
  count: SCENES.filter((scene) => scene.when === when).length,
}));

export function SceneRibbon({
  current,
  travel = 0,
  disabled,
  onChoose,
}: {
  current: SceneId;
  travel?: number;
  disabled: boolean;
  onChoose?: (id: SceneId) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const index = SCENES.findIndex((scene) => scene.id === current);

  useEffect(() => {
    const scroller = scrollRef.current;
    const button = scroller?.querySelector<HTMLElement>('[data-current="true"]');
    if (!scroller || !button) return;
    scroller.scrollLeft = button.offsetLeft - (scroller.clientWidth - button.offsetWidth) / 2;
  }, [index]);

  return (
    <div
      ref={scrollRef}
      className={styles.scroller}
      role={onChoose ? "navigation" : "group"}
      aria-label={onChoose ? "때 고르기" : "지금 때"}
    >
      <div
        className={styles.ribbon}
        data-travelling={travel > 0 ? "true" : undefined}
        style={{ "--count": SCENES.length, "--i": index, "--travel": travel } as CSSProperties}
      >
        {WHENS.map(({ when, first, count }) => (
          <span key={when} style={{ gridColumn: `${first + 1} / span ${count}` }}>
            {when}
          </span>
        ))}
        <i aria-hidden="true" />
        {SCENES.map((scene, order) => {
          const isCurrent = scene.id === current;
          const shared = {
            className: `${styles.scene} ${styles[travel === 1 && order === index + 1 ? "reached" : scene.sky]}`,
            style: { gridColumn: order + 1 },
            "data-current": isCurrent ? "true" : undefined,
          };
          return onChoose ? (
            <button
              key={scene.id}
              type="button"
              {...shared}
              aria-pressed={isCurrent}
              disabled={disabled}
              onClick={() => onChoose(scene.id)}
            >
              {scene.label}
            </button>
          ) : (
            <b key={scene.id} {...shared} aria-current={isCurrent ? "step" : undefined}>
              {scene.label}
            </b>
          );
        })}
        {travel > 0 ? (
          <div className={styles.covered} aria-hidden="true">
            {SCENES.map((scene) => (
              <b key={scene.id}>{scene.label}</b>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
