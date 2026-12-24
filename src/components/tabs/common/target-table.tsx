import { ReactNode, useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useAppTranslation } from "@/lib/i18n";
import type { TranslationTarget } from "@/lib/types/minecraft";
import { cn } from "@/lib/utils";

export interface TargetColumn {
  key: string;
  label: string;
  className?: string;
  render?: (target: TranslationTarget, context: { targetLanguage: string; updateTarget: (patch: Partial<TranslationTarget>) => void }) => ReactNode;
}

export function TargetTable({ targets, columns, filterText, targetLanguage, disabled, onToggle, onToggleAll, onUpdate }: {
  targets: TranslationTarget[];
  columns: TargetColumn[];
  filterText: string;
  targetLanguage: string;
  disabled: boolean;
  onToggle: (target: TranslationTarget, selected: boolean) => void;
  /** Applies to the rows that match the search. */
  onToggleAll: (rows: TranslationTarget[], selected: boolean) => void;
  onUpdate: (target: TranslationTarget, patch: Partial<TranslationTarget>) => void;
}) {
  const { t } = useAppTranslation();
  const [sort, setSort] = useState({ column: "name", ascending: true });
  const rows = useMemo(() => {
    const query = filterText.toLowerCase();
    return targets
      .filter(target => !query || target.name.toLowerCase().includes(query) || target.id.toLowerCase().includes(query))
      .sort((a, b) => {
        const left = a[sort.column as keyof TranslationTarget];
        const right = b[sort.column as keyof TranslationTarget];
        if (typeof left !== "string" || typeof right !== "string") return 0;
        return sort.ascending ? left.localeCompare(right) : right.localeCompare(left);
      });
  }, [targets, filterText, sort]);
  const selected = rows.filter(target => target.selected).length;

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="border-b text-left text-muted-foreground">
            <th className="w-12 py-2 pl-4">
              <Checkbox
                aria-label={t("workspace.selectAll")}
                checked={selected === 0 ? false : selected === rows.length ? true : "indeterminate"}
                onCheckedChange={checked => onToggleAll(rows, checked === true)}
                disabled={disabled}
              />
            </th>
            {columns.map(column => (
              <th
                key={column.key}
                aria-sort={sort.column !== column.key ? undefined : sort.ascending ? "ascending" : "descending"}
                className={cn("px-3 py-2 font-medium", column.className)}
              >
                <button
                  type="button"
                  className="flex items-center gap-1 hover:text-foreground"
                  onClick={() => setSort(current => ({ column: column.key, ascending: current.column !== column.key || !current.ascending }))}
                >
                  {t(column.label)}
                  {sort.column === column.key && (sort.ascending ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(target => (
            <tr
              key={`${target.id}-${target.path}`}
              className={cn("border-b last:border-0 hover:bg-accent", !disabled && "cursor-pointer", target.selected && "bg-primary/8")}
              onClick={event => {
                if (disabled || (event.target as HTMLElement).closest("button, label, input, a")) return;
                onToggle(target, !target.selected);
              }}
            >
              <td className="py-2.5 pl-4">
                <Checkbox
                  aria-label={target.name}
                  checked={target.selected}
                  onCheckedChange={checked => onToggle(target, checked === true)}
                  disabled={disabled}
                />
              </td>
              {columns.map(column => (
                <td key={column.key} className={cn("px-3 py-2.5", column.className)}>
                  {column.render
                    ? column.render(target, { targetLanguage, updateTarget: patch => onUpdate(target, patch) })
                    : target[column.key as keyof TranslationTarget] as ReactNode}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground">{t("workspace.noMatches")}</p>}
    </div>
  );
}

/** Name first; identifiers and file names stay readable without competing with it. */
export function TargetName({ name, detail }: { name: string; detail: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium" title={name}>{name}</p>
      <p className="truncate text-xs text-muted-foreground" title={detail}>{detail}</p>
    </div>
  );
}
