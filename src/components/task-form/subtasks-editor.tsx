"use client";

import { type KeyboardEvent, useState } from "react";

import { IconChecklist, IconPlus, IconX } from "@tabler/icons-react";

import { useTranslation } from "@/providers/settings-provider";

import { Checkbox } from "@/components/ui/checkbox";

import type { Subtask } from "@/features/tasks/types";

interface SubtasksEditorProps {
  onChange: (subtasks: Subtask[]) => void;
  subtasks: Subtask[];
}

function createSubtaskId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function SubtasksEditor({ onChange, subtasks }: SubtasksEditorProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState("");

  const completedCount = subtasks.filter((s) => s.completed).length;

  function handleAdd() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...subtasks, { completed: false, id: createSubtaskId(), title: trimmed }]);
    setDraft("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    }
  }

  function handleToggle(id: string) {
    onChange(subtasks.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)));
  }

  function handleRename(id: string, title: string) {
    onChange(subtasks.map((s) => (s.id === id ? { ...s, title } : s)));
  }

  function handleRemove(id: string) {
    onChange(subtasks.filter((s) => s.id !== id));
  }

  return (
    <div className="space-y-2.5 rounded-2xl bg-neutral-100/70 p-3 dark:bg-neutral-800/40">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <IconChecklist className="text-neutral-500 dark:text-neutral-400" size={15} stroke={2} />
          <span className="font-medium text-neutral-700 text-xs dark:text-neutral-300">
            {t.tasks.subtasksLabel}
          </span>
        </div>
        {subtasks.length > 0 ? (
          <span className="rounded-full bg-white px-2 py-0.5 font-medium text-[11px] text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
            {completedCount}/{subtasks.length}
          </span>
        ) : null}
      </div>

      {subtasks.length > 0 ? (
        <ul className="space-y-1.5">
          {subtasks.map((subtask) => (
            <li
              className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-1.5 shadow-2xs dark:bg-neutral-900/80"
              key={subtask.id}
            >
              <Checkbox
                checked={subtask.completed}
                className="h-4 w-4 rounded-full"
                onCheckedChange={() => handleToggle(subtask.id)}
              />
              <input
                type="text"
                value={subtask.title}
                className={`min-w-0 flex-1 bg-transparent text-xs outline-none ${
                  subtask.completed
                    ? "text-neutral-400 line-through dark:text-neutral-500"
                    : "text-neutral-800 dark:text-neutral-200"
                }`}
                onChange={(e) => handleRename(subtask.id, e.target.value)}
              />
              <button
                aria-label={t.common.cancel}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-rose-500 dark:hover:bg-neutral-800"
                type="button"
                onClick={() => handleRemove(subtask.id)}
              >
                <IconX size={13} stroke={2} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex items-center gap-2">
        <input
          className="h-9 min-w-0 flex-1 rounded-xl bg-white px-3 text-xs text-neutral-900 outline-none placeholder:text-neutral-400 dark:bg-neutral-900/80 dark:text-neutral-100"
          placeholder={t.tasks.subtaskPlaceholder}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          aria-label={t.tasks.addSubtask}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white transition-transform hover:bg-orange-600 active:scale-95 disabled:opacity-40"
          disabled={!draft.trim()}
          type="button"
          onClick={handleAdd}
        >
          <IconPlus size={16} stroke={2.2} />
        </button>
      </div>
    </div>
  );
}
