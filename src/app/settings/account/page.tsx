"use client";

import { useTranslation } from "@/providers/settings-provider";

import { SubpageHeader } from "@/components/subpage-header";

import { AccountSection } from "../_components/account-section";

export default function AccountSettingsPage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <SubpageHeader backHref="/settings" backLabel={t.settings.title} />
      <div className="space-y-1">
        <h1 className="font-bold text-neutral-900 text-xl tracking-tight dark:text-neutral-100">
          {t.auth.title}
        </h1>
        <p className="text-neutral-500 text-xs dark:text-neutral-400">{t.auth.description}</p>
      </div>
      <AccountSection />
    </div>
  );
}
