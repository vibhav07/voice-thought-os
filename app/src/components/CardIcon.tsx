import { CARD_ICON_TONES, resolveCardIcon, type CardIconInput } from "../lib/cardIcons";

export type CardIconSize = "xs" | "sm" | "md" | "lg";

interface CardIconProps extends CardIconInput {
  size?: CardIconSize;
  theme?: "light" | "dark";
  className?: string;
}

const SIZE_MAP: Record<
  CardIconSize,
  { wrapper: string; icon: string; strokeWidth: number }
> = {
  xs: { wrapper: "h-6 w-6 rounded-[7px]", icon: "h-3.5 w-3.5", strokeWidth: 2 },
  sm: { wrapper: "h-8 w-8 rounded-[10px]", icon: "h-4 w-4", strokeWidth: 2 },
  md: { wrapper: "h-10 w-10 rounded-[12px]", icon: "h-5 w-5", strokeWidth: 1.9 },
  lg: { wrapper: "h-12 w-12 rounded-[14px]", icon: "h-6 w-6", strokeWidth: 1.85 },
};

export function CardIcon({
  size = "md",
  theme = "light",
  className = "",
  ...input
}: CardIconProps) {
  const spec = resolveCardIcon(input);
  const Icon = spec.icon;
  const dims = SIZE_MAP[size];
  const toneClass = CARD_ICON_TONES[spec.tone][theme];

  return (
    <span
      aria-hidden="true"
      data-testid="card-header-icon"
      data-icon-label={spec.label}
      className={`inline-flex shrink-0 items-center justify-center ring-1 ring-inset ${dims.wrapper} ${toneClass} ${className}`}
    >
      <Icon className={dims.icon} strokeWidth={dims.strokeWidth} />
    </span>
  );
}
