"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useLiveQuery } from "dexie-react-hooks";

import { useTranslation } from "@/providers/settings-provider";

import { SubpageHeader } from "@/components/subpage-header";
import { Button } from "@/components/ui/button";

import { listRepository } from "@/features/lists/services/dexie-list-repository";
import { DeleteTaskListPolicy } from "@/features/lists/types";

import { db } from "@/db/database";

import { ProjectForm } from "../_components/project-form";

function EditProjectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const { t } = useTranslation();

  const list = useLiveQuery(() => (id ? db.taskLists.get(id) : undefined), [id]);

  if (!id || list === null) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center shadow-2xs ring-1 ring-black/[0.04] dark:bg-neutral-900/80 dark:ring-white/[0.06]">
        <p className="text-neutral-600 text-sm dark:text-neutral-400">{t.common.retry}</p>
        <Button
          className="mt-4 rounded-xl text-xs"
          type="button"
          variant="outline"
          onClick={() => router.push("/more/projects")}
        >
          {t.common.back}
        </Button>
      </div>
    );
  }

  if (!list) {
    return null;
  }

  async function handleUpdate(values: { color: string; icon: string; name: string }) {
    if (!id) return;
    await listRepository.update(id, values);
    router.push("/more/projects");
  }

  async function handleDelete(policy: DeleteTaskListPolicy) {
    if (!id) return;
    await listRepository.delete(id, policy);
    router.push("/more/projects");
  }

  return (
    <ProjectForm
      isEdit
      initialList={list}
      title={t.lists.editList}
      onCancel={() => router.push("/more/projects")}
      onDelete={handleDelete}
      onSubmit={handleUpdate}
    />
  );
}

export default function EditProjectPage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <SubpageHeader backHref="/more/projects" backLabel={t.lists.title} />
      <Suspense fallback={null}>
        <EditProjectContent />
      </Suspense>
    </div>
  );
}
