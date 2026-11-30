"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";

import { IconChevronLeft, IconChevronRight, IconFolder, IconPlus } from "@tabler/icons-react";
import { useLiveQuery } from "dexie-react-hooks";

import { useTranslation } from "@/providers/settings-provider";

import { EmptyState } from "@/components/empty-state";
import { SubpageHeader } from "@/components/subpage-header";
import { TaskFab } from "@/components/task-fab";
import { Button } from "@/components/ui/button";

import { CategoryIcon } from "@/features/categories/components/category-icon";
import { getCategoryColor } from "@/features/categories/constants";

import { useDirection } from "@/hooks/use-direction";

import { cn } from "@/lib/utils";

import { db } from "@/db/database";

export function ProjectsManager() {
  const router = useRouter();
  const { t } = useTranslation();
  const { isRtl } = useDirection();
  const ChevronIcon = isRtl ? IconChevronLeft : IconChevronRight;

  const listsInDb = useLiveQuery(() => db.taskLists.orderBy("order").toArray(), []);
  const tasksInDb = useLiveQuery(() => db.tasks.toArray(), []);

  const lists = useMemo(() => listsInDb ?? [], [listsInDb]);
  const taskCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const task of tasksInDb ?? []) {
      if (task.completed || !task.listId) continue;
      map.set(task.listId, (map.get(task.listId) ?? 0) + 1);
    }
    return map;
  }, [tasksInDb]);

  return (
    <div className="space-y-4">
      <SubpageHeader backHref="/more" backLabel={t.more.title} />

      <h1 className="font-bold text-neutral-900 text-xl tracking-tight dark:text-neutral-100">
        {t.lists.title}
      </h1>

      {lists.length === 0 ? (
        <EmptyState
          framed
          description={t.lists.emptyDesc}
          icon={IconFolder}
          title={t.lists.emptyTitle}
          action={
            <Button
              className="min-h-10 gap-1.5 rounded-xl px-5"
              size="sm"
              type="button"
              onClick={() => router.push("/more/projects/new")}
            >
              <IconPlus size={15} stroke={2.4} />
              <span>{t.lists.addList}</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {lists.map((list) => {
            const colorDetails = getCategoryColor(list.color);
            const count = taskCounts.get(list.id) ?? 0;

            return (
              <button
                className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-3 text-start shadow-2xs ring-1 ring-black/[0.04] transition-all hover:bg-neutral-50/70 active:scale-[0.99] dark:bg-neutral-900/80 dark:ring-white/[0.06] dark:hover:bg-neutral-900"
                key={list.id}
                type="button"
                onClick={() => router.push(`/more/projects/edit?id=${list.id}`)}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      colorDetails.iconBgClass,
                    )}
                  >
                    <CategoryIcon iconId={list.icon} size={18} stroke={1.9} />
                  </span>
                  <p className="truncate font-medium text-neutral-900 text-sm dark:text-neutral-100">
                    {list.name}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-semibold text-[11px] text-neutral-600 tabular-nums dark:bg-neutral-800 dark:text-neutral-300">
                    {count}
                  </span>
                  <ChevronIcon
                    className="h-4 w-4 text-neutral-400/70 dark:text-neutral-500/70"
                    stroke={2}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <TaskFab ariaLabel={t.lists.addList} onClick={() => router.push("/more/projects/new")} />
    </div>
  );
}
