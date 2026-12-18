import { useEffect, useRef } from "react";
import { paintAlley, SCENERY_PARTS } from "./alleyScene";
import { SCENES, type SceneId } from "./scenes";
import styles from "./AlleyStepper.module.css";

const WALK_MS = 190;
const ARRIVED = 0.002;

export function AlleyStepper({
  current,
  travel = 0,
  busy,
  calm,
  clearance,
}: {
  current: SceneId;
  travel?: number;
  busy: boolean;
  calm: boolean;
  clearance: number;
}) {
  const alleyRef = useRef<HTMLDivElement>(null);
  const index = SCENES.findIndex((scene) => scene.id === current);
  const place = index + travel;
  const shown = useRef(place);

  useEffect(() => {
    const alley = alleyRef.current;
    if (!alley) return;
    const paint = () => paintAlley(alley, shown.current, clearance);
    let before = performance.now();
    let frame = 0;
    const walk = (clock: number) => {
      const share = calm ? 1 : 1 - Math.exp(-Math.max(0, clock - before) / WALK_MS);
      before = clock;
      const next = shown.current + (place - shown.current) * share;
      const arrived = Math.abs(next - place) < ARRIVED;
      shown.current = arrived ? place : next;
      paint();
      if (!arrived) frame = requestAnimationFrame(walk);
    };
    paint();
    frame = requestAnimationFrame(walk);
    window.addEventListener("resize", paint);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", paint);
    };
  }, [place, clearance, calm]);

  return (
    <div ref={alleyRef} className={styles.alley} data-busy={busy ? "true" : undefined}>
      <div className={styles.scenery} aria-hidden="true">
        <div className={styles.sky} data-part="sky" />
        <svg>
          {SCENERY_PARTS.map((part) => (
            <path key={part} className={styles[part]} data-part={part} />
          ))}
        </svg>
      </div>
      <svg className={styles.path} aria-hidden="true">
        <path className={styles.road} data-part="road" />
        <path className={styles.walked} data-part="walked" />
      </svg>
      <ol aria-label="지금 때">
        {SCENES.map((scene, order) => (
          <li
            key={scene.id}
            className={styles.post}
            data-step={scene.id}
            aria-current={order === index ? "step" : undefined}
          >
            <i className={styles.window} />
            <span className={styles.sign}>{scene.label}</span>
          </li>
        ))}
      </ol>
      <p className={styles.day} data-part="day" aria-hidden="true" />
    </div>
  );
}
