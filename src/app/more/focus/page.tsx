"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { useTranslation } from "@/providers/settings-provider";

import { SubpageHeader } from "@/components/subpage-header";

import { PomodoroTimer } from "./_components/pomodoro-timer";

function FocusPageContent() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const taskId = searchParams.get("taskId");

  return (
    <div className="space-y-3">
      <SubpageHeader backHref="/more" backLabel={t.more.title} />
      <PomodoroTimer initialTaskId={taskId} />
    </div>
  );
}

export default function MoreFocusPage() {
  return (
    <Suspense>
      <FocusPageContent />
    </Suspense>
  );
}
