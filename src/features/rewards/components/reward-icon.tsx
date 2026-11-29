"use client";

import {
  IconBook,
  IconCoffee,
  IconDeviceGamepad2,
  IconGift,
  IconHeadphones,
  IconIceCream,
  IconMovie,
  IconPizza,
  IconPlane,
  IconShoppingBag,
  IconSparkles,
  IconStar,
} from "@tabler/icons-react";

export const REWARD_ICONS = [
  { icon: IconGift, id: "gift" },
  { icon: IconCoffee, id: "coffee" },
  { icon: IconMovie, id: "movie" },
  { icon: IconDeviceGamepad2, id: "gamepad" },
  { icon: IconHeadphones, id: "music" },
  { icon: IconPizza, id: "food" },
  { icon: IconIceCream, id: "treat" },
  { icon: IconShoppingBag, id: "shopping" },
  { icon: IconBook, id: "book" },
  { icon: IconPlane, id: "travel" },
  { icon: IconSparkles, id: "sparkles" },
  { icon: IconStar, id: "star" },
] as const;

interface RewardIconProps {
  className?: string;
  iconId?: string;
  size?: number;
  stroke?: number;
}

export function RewardIcon({ className, iconId, size = 18, stroke = 1.9 }: RewardIconProps) {
  const matched = REWARD_ICONS.find((item) => item.id === iconId);
  const IconComp = matched ? matched.icon : IconGift;
  return <IconComp className={className} size={size} stroke={stroke} />;
}
