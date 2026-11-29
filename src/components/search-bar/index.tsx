"use client";

import { IconSearch, IconX } from "@tabler/icons-react";

import { useTranslation } from "@/providers/settings-provider";

import { cn } from "@/lib/utils";

interface SearchBarProps {
  className?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}

export function SearchBar({ className, onChange, placeholder, value }: SearchBarProps) {
  const { language, t } = useTranslation();
  const isFa = language === "fa";
  const resolvedPlaceholder = placeholder ?? (isFa ? "جستجو..." : "Search...");

  return (
    <div className={cn("relative flex items-center", className)}>
      <IconSearch
        aria-hidden="true"
        className="pointer-events-none absolute start-3 text-neutral-500 dark:text-neutral-400"
        size={16}
        stroke={2}
      />
      <input
        aria-label={resolvedPlaceholder}
        placeholder={resolvedPlaceholder}
        type="search"
        value={value}
        className={cn(
          "h-10 w-full rounded-xl bg-neutral-200/75 ps-9 text-neutral-900 text-sm outline-none transition-colors placeholder:text-neutral-500 focus:bg-white focus:ring-2 focus:ring-orange-500/30 dark:bg-neutral-800/85 dark:text-neutral-100 dark:placeholder:text-neutral-400 dark:focus:bg-neutral-900",
          value ? "pe-10" : "pe-3.5",
        )}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          aria-label={t.common.close}
          className="absolute end-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-400/30 text-neutral-600 transition-colors after:absolute after:-inset-2 after:content-[''] hover:bg-neutral-400/50 active:scale-95 dark:bg-neutral-600/50 dark:text-neutral-200"
          type="button"
          onClick={() => onChange("")}
        >
          <IconX size={13} stroke={2.4} />
        </button>
      )}
    </div>
  );
}
