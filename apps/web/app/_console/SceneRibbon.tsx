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
  onChoose: (id: SceneId) => void;
}) {
  const scrollRef = useRef<HTMLElement>(null);
  const index = SCENES.findIndex((scene) => scene.id === current);

  useEffect(() => {
    const scroller = scrollRef.current;
    const button = scroller?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!scroller || !button) return;
    scroller.scrollLeft = button.offsetLeft - (scroller.clientWidth - button.offsetWidth) / 2;
  }, [index]);

  return (
    <nav ref={scrollRef} className={styles.scroller} aria-label="때 고르기">
      <div
        className={styles.ribbon}
        data-travelling={travel > 0 ? "true" : undefined}
        style={
          { "--count": SCENES.length, "--i": index, "--travel": travel } as CSSProperties
        }
      >
        {WHENS.map(({ when, first, count }) => (
          <span key={when} style={{ gridColumn: `${first + 1} / span ${count}` }}>
            {when}
          </span>
        ))}
        <i aria-hidden="true" />
        {SCENES.map((scene, order) => (
          <button
            key={scene.id}
            type="button"
            className={styles[travel === 1 && order === index + 1 ? "reached" : scene.sky]}
            style={{ gridColumn: order + 1 }}
            aria-pressed={scene.id === current}
            disabled={disabled}
            onClick={() => onChoose(scene.id)}
          >
            {scene.label}
          </button>
        ))}
        {travel > 0 ? (
          <div className={styles.covered} aria-hidden="true">
            {SCENES.map((scene) => (
              <b key={scene.id}>{scene.label}</b>
            ))}
          </div>
        ) : null}
      </div>
    </nav>
  );
}
