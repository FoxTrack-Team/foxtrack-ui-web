"use client";

import { useRouter } from "next/navigation";

import { useTranslation } from "@/providers/settings-provider";

import { SubpageHeader } from "@/components/subpage-header";

import { listRepository } from "@/features/lists/services/dexie-list-repository";

import { ProjectForm } from "../_components/project-form";

export default function NewProjectPage() {
  const router = useRouter();
  const { t } = useTranslation();

  async function handleCreate(values: { color: string; icon: string; name: string }) {
    await listRepository.create(values);
    router.push("/more/projects");
  }

  return (
    <div className="space-y-4">
      <SubpageHeader backHref="/more/projects" backLabel={t.lists.title} />
      <ProjectForm
        title={t.lists.createList}
        onCancel={() => router.push("/more/projects")}
        onSubmit={handleCreate}
      />
    </div>
  );
}
