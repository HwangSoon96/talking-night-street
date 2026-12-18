import { ICONS } from "./icons";

export type IconName = keyof typeof ICONS;

const KIND_ICONS: Record<string, IconName> = {
  noodle: "국수",
  korean: "한식",
  cafe: "카페",
  snack: "분식",
};

export function kindIcon(kind: string): IconName {
  return KIND_ICONS[kind] ?? "아무거나";
}

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const shapes = ICONS[name];
  return (
    <svg
      viewBox="0 0 256 256"
      width="1.25em"
      height="1.25em"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      {shapes.map((shape) =>
        "stroke" in shape ? (
          <path
            key={shape.d}
            d={shape.d}
            fill="none"
            stroke="currentColor"
            strokeWidth={shape.stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            key={shape.d}
            d={shape.d}
            opacity={"opacity" in shape ? shape.opacity : undefined}
          />
        ),
      )}
    </svg>
  );
}
