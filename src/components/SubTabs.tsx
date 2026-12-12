import type { LucideIcon } from "lucide-react";

export interface SubTabItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  /** Small pill shown next to the label (a count or a short word). */
  badge?: string;
  /** Render the badge in a monospace font (used for counts). */
  badgeMono?: boolean;
  /** Draw attention to the badge while the tab is not selected. */
  badgeEmphasis?: boolean;
}

interface SubTabsProps<T extends string> {
  tabs: ReadonlyArray<SubTabItem<T>>;
  active: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}

/** Second-level navigation shared by every view that splits into sections. */
export default function SubTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
}: SubTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0f0f11] border border-zinc-200 dark:border-zinc-800"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const selected = active === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            title={tab.label}
            onClick={() => onChange(tab.id)}
            className={`flex flex-auto items-center justify-center gap-2 min-w-0 px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              selected
                ? "bg-zinc-950 text-white dark:bg-white dark:text-black shadow-sm"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900"
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md shrink-0 ${
                  tab.badgeMono ? "font-mono" : "font-semibold"
                } ${
                  selected
                    ? "bg-white/20 text-white dark:bg-black/15 dark:text-black"
                    : tab.badgeEmphasis
                    ? "bg-zinc-950 text-white dark:bg-white dark:text-black"
                    : "bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
