"use client";

import { useRouter } from "next/navigation";

import { useTranslation } from "@/providers/settings-provider";

import { SubpageHeader } from "@/components/subpage-header";

import { createReward } from "@/features/rewards/services/gamification";

import { RewardForm } from "../../_components/reward-form";

export default function NewRewardPage() {
  const router = useRouter();
  const { language } = useTranslation();
  const isFa = language === "fa";

  return (
    <div className="space-y-4">
      <SubpageHeader
        backHref="/more/rewards/shop"
        backLabel={isFa ? "فروشگاه پاداش‌ها" : "Rewards Shop"}
      />

      <h1 className="font-bold text-base text-neutral-900 tracking-tight dark:text-neutral-100">
        {isFa ? "پاداش جدید" : "New Reward"}
      </h1>

      <RewardForm
        onCancel={() => router.push("/more/rewards/shop")}
        onSubmit={async ({ cost, icon, title }) => {
          await createReward(title, cost, icon);
          router.push("/more/rewards/shop");
        }}
      />
    </div>
  );
}
