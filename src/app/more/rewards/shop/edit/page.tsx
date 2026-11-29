"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useLiveQuery } from "dexie-react-hooks";

import { useTranslation } from "@/providers/settings-provider";

import { SubpageHeader } from "@/components/subpage-header";

import { deleteReward, updateReward } from "@/features/rewards/services/gamification";

import { db } from "@/db/database";

import { RewardForm } from "../../_components/reward-form";

function EditRewardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rewardId = searchParams.get("id");
  const { language } = useTranslation();
  const isFa = language === "fa";

  const reward = useLiveQuery(() => (rewardId ? db.rewards.get(rewardId) : undefined), [rewardId]);

  if (!rewardId) {
    return (
      <div className="space-y-4">
        <SubpageHeader
          backHref="/more/rewards/shop"
          backLabel={isFa ? "فروشگاه پاداش‌ها" : "Rewards Shop"}
        />
        <p className="text-neutral-500 text-xs dark:text-neutral-400">
          {isFa ? "پاداش مورد نظر یافت نشد." : "Reward not found."}
        </p>
      </div>
    );
  }

  if (reward === undefined) {
    return (
      <div className="space-y-4">
        <SubpageHeader
          backHref="/more/rewards/shop"
          backLabel={isFa ? "فروشگاه پاداش‌ها" : "Rewards Shop"}
        />
        <div className="h-64 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-neutral-800/60" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SubpageHeader
        backHref="/more/rewards/shop"
        backLabel={isFa ? "فروشگاه پاداش‌ها" : "Rewards Shop"}
      />

      <h1 className="font-bold text-base text-neutral-900 tracking-tight dark:text-neutral-100">
        {isFa ? "ویرایش پاداش" : "Edit Reward"}
      </h1>

      <RewardForm
        isEdit
        key={reward.id}
        initialValues={{
          cost: reward.cost,
          icon: reward.icon ?? "gift",
          title: reward.title,
        }}
        onCancel={() => router.push("/more/rewards/shop")}
        onDelete={async () => {
          await deleteReward(reward.id);
          router.push("/more/rewards/shop");
        }}
        onSubmit={async ({ cost, icon, title }) => {
          await updateReward(reward.id, title, cost, icon);
          router.push("/more/rewards/shop");
        }}
      />
    </div>
  );
}

export default function EditRewardPage() {
  return (
    <Suspense>
      <EditRewardContent />
    </Suspense>
  );
}
