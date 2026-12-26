"use client";

import * as React from "react";
import type { GiftFilterValue } from "@/lib/types/storefront";
import { cn } from "@/lib/utils";

interface GiftFilterTabsProps {
  value: GiftFilterValue;
  onChange: (next: GiftFilterValue) => void;
  counts: {
    all: number;
    available: number;
    completed: number;
  };
}

const FILTER_OPTIONS: Array<{ value: GiftFilterValue; label: string }> = [
  { value: "all", label: "Todos" },
  { value: "available", label: "Disponíveis" },
  { value: "completed", label: "Concluídos" },
];

export function GiftFilterTabs({
  value,
  onChange,
  counts,
}: GiftFilterTabsProps) {
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % FILTER_OPTIONS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + FILTER_OPTIONS.length) % FILTER_OPTIONS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = FILTER_OPTIONS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetOption = FILTER_OPTIONS[nextIndex];
      onChange(targetOption.value);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div
      role="tablist"
      aria-label="Filtrar presentes"
      className="flex items-center justify-center gap-6 border-b border-border sm:gap-10"
    >
      {FILTER_OPTIONS.map((option, index) => {
        const isActive = value === option.value;
        const count = counts[option.value];

        return (
          <button
            key={option.value}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`gift-tab-${option.value}`}
            aria-selected={isActive}
            aria-controls="gift-grid-panel"
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "-mb-px inline-flex cursor-pointer items-center gap-2 border-b-2 px-1 pb-3.5 text-xs tracking-[0.14em] uppercase transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-4 focus-visible:ring-offset-background sm:text-[13px]",
              isActive
                ? "border-primary font-medium text-foreground"
                : "border-transparent font-normal text-muted-foreground hover:text-foreground"
            )}
          >
            <span>{option.label}</span>
            <span
              className={cn(
                "text-[11px] tabular-nums",
                isActive ? "text-foreground/75" : "text-muted-foreground/80"
              )}
            >
              ({count})
            </span>
          </button>
        );
      })}
    </div>
  );
}
