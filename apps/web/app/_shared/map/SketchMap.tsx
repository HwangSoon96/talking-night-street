import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import type { ShopId } from "@/app/_shared/api/types";
import { Icon, kindIcon } from "@/app/_shared/ui/Icon";
import { SHOP_NAMES } from "@/app/_shared/ui/format";
import { SheetHeightContext } from "@/app/_shared/ui/sheet";
import { sketchInsets, type Size } from "./fit";
import {
  glowSegments,
  headingDegrees,
  projectInto,
  routePath,
  shopName,
  shopPoint,
  smooth,
  startPoint,
} from "./geometry";
import { goneWord, lastOrderNote } from "./pin-text";
import { DRAW_MS, holdCss } from "./timing";
import styles from "./WalkMap.module.css";

const FALLBACK_SIZE: Size = { width: 390, height: 844 };
const DROP_SETTLE_MS = 2500;

function useMeasuredSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>(FALLBACK_SIZE);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const box = node.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        setSize((current) =>
          Math.round(current.width) === Math.round(box.width) &&
          Math.round(current.height) === Math.round(box.height)
            ? current
            : { width: Math.round(box.width), height: Math.round(box.height) },
        );
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
}

type Props = {
  wide?: boolean;
  from: string;
  target: ShopId;
  goneShop?: ShopId;
  goneReason?: string;
  lastOrder?: string;
  openShops: ShopId[];
  light?: boolean;
};

type SceneProps = Props & { project: ReturnType<typeof projectInto>; animate: boolean };

function Anchor({ at, children }: { at: { x: number; y: number }; children: ReactNode }) {
  return (
    <div className={styles.at} style={{ left: at.x, top: at.y }}>
      {children}
    </div>
  );
}

function RouteScene({
  from,
  target,
  goneShop,
  goneReason,
  lastOrder,
  openShops,
  light,
  project,
  animate,
}: SceneProps) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!animate) return;
    const timer = setTimeout(() => setSettled(true), DROP_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [animate]);
  const dropping = animate && !settled;

  const path = smooth(routePath(from, target));
  const points = path.map(project);
  const line = (list: { x: number; y: number }[]) =>
    "M" + list.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L");
  const segments = glowSegments(path);
  const lamps = openShops.filter((id) => id !== target && id !== goneShop);
  const kind = SHOP_NAMES[target]?.kind ?? "any";
  const note = lastOrderNote(lastOrder);

  return (
    <>
      <svg
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        data-testid="walk-route"
      >
        {light ? <path d={line(points)} stroke="#0E1746" strokeWidth={13} /> : null}
        {segments.map((segment, index) => (
          <path
            key={index}
            className={dropping ? styles.dr : undefined}
            style={
              dropping
                ? ({ "--d": holdCss((DRAW_MS * index) / segments.length) } as CSSProperties)
                : undefined
            }
            d={line(segment.points.map(project))}
            stroke={segment.color}
            strokeWidth={7}
          />
        ))}
      </svg>
      <div
        className={`${styles.layer} ${dropping ? styles.drop : ""}`}
        style={dropping ? ({ "--d": holdCss(DRAW_MS) } as CSSProperties) : undefined}
      >
        <Anchor at={project(startPoint(from))}>
          <div className={styles.start}>
            <u style={{ transform: `rotate(${headingDegrees(path)}deg)` }} />
            <i />
            <span>지금 계신 곳</span>
          </div>
        </Anchor>
        {lamps.map((id) => (
          <Anchor key={id} at={project(shopPoint(id))}>
            <i className={styles.lamp} />
          </Anchor>
        ))}
        {goneShop ? (
          <Anchor at={project(shopPoint(goneShop))}>
            <div className={`${styles.pin} ${styles.off}`}>
              <span className={styles.tag}>
                {shopName(goneShop)} {goneWord(goneReason)}
              </span>
              <i />
              <u />
            </div>
          </Anchor>
        ) : null}
        <Anchor at={project(shopPoint(target))}>
          <div className={styles.pin}>
            <span className={styles.tag}>
              <span className={styles.win}>
                <Icon name={kindIcon(kind)} />
              </span>
              <span>
                <b>{shopName(target)}</b>
                {note}
              </span>
            </span>
            <i />
            <u />
          </div>
        </Anchor>
      </div>
    </>
  );
}

export function SketchMap(props: Props) {
  const reduced = useReducedMotion();
  const sheet = useContext(SheetHeightContext);
  const { ref, size } = useMeasuredSize();
  const { from, target, goneShop } = props;
  const path = smooth(routePath(from, target));
  const points = [...path, shopPoint(target), ...(goneShop ? [shopPoint(goneShop)] : [])];
  const project = projectInto(points, { ...size, padding: sketchInsets(size, sheet, props.wide) });
  return (
    <div ref={ref} className={styles.sketch}>
      <RouteScene
        key={`${from}>${target}>${goneShop ?? ""}`}
        {...props}
        project={project}
        animate={!reduced}
      />
    </div>
  );
}
