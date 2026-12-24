import { FolderOpen, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { useAppTranslation } from "@/lib/i18n";

export interface ScanProgress {
  currentFile: string;
  processedCount: number;
  totalCount?: number;
  scanType?: string;
}

/** Fills the list area until there is something to choose from, with the one next step. */
export function ScanState({ hasDirectory, isScanning, scanProgress, customFiles, scanningLabel, emptyLabel, selectLabel, scanLabel, disabled, onSelect, onScan }: {
  hasDirectory: boolean;
  isScanning: boolean;
  scanProgress?: ScanProgress;
  customFiles: boolean;
  scanningLabel: string;
  emptyLabel: string;
  selectLabel: string;
  scanLabel: string;
  disabled: boolean;
  onSelect: () => void;
  onScan: () => void;
}) {
  const { t } = useAppTranslation();

  if (isScanning) {
    const processed = scanProgress?.processedCount ?? 0;
    const total = scanProgress?.totalCount;
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><Spinner /></EmptyMedia>
          <EmptyTitle role="status">{t(scanningLabel)}</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          {total ? <Progress value={Math.round((processed / total) * 100)} /> : null}
          <p className="w-full truncate text-muted-foreground">
            {processed > 0 ? `${processed}${total ? ` / ${total}` : ""}` : t("misc.pleaseWait")}
            {scanProgress?.currentFile && ` · ${scanProgress.currentFile}`}
          </p>
        </EmptyContent>
      </Empty>
    );
  }

  if (!hasDirectory) {
    return (
      <Empty>
        <EmptyHeader className="max-w-lg">
          <EmptyMedia variant="icon"><FolderOpen aria-hidden /></EmptyMedia>
          <EmptyTitle>{t(customFiles ? "workspace.chooseFiles" : "workspace.chooseGame")}</EmptyTitle>
          <EmptyDescription>{t(customFiles ? "workspace.chooseFilesHint" : "workspace.chooseGameHint")}</EmptyDescription>
        </EmptyHeader>
        <Button size="lg" onClick={onSelect} disabled={disabled}>{t(selectLabel)}</Button>
      </Empty>
    );
  }

  return (
    <Empty>
      <EmptyHeader className="max-w-lg">
        <EmptyMedia variant="icon"><Search aria-hidden /></EmptyMedia>
        <EmptyDescription>{t(emptyLabel)}</EmptyDescription>
      </EmptyHeader>
      <Button size="lg" onClick={onScan} disabled={disabled}>{t(scanLabel)}</Button>
    </Empty>
  );
}
