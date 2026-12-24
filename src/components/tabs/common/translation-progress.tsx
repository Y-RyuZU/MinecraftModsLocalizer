import { Button } from "@/components/ui/button";
import { LogButton } from "@/components/ui/log-button";
import { Progress } from "@/components/ui/progress";
import { useAppTranslation } from "@/lib/i18n";

export function TranslationProgress({ batchPhase, progressLabel, progress, wholeProgress, currentFile, onCancel }: {
  /** Set only while a provider Batch is running. */
  batchPhase?: string;
  progressLabel: string;
  progress: number;
  wholeProgress: number;
  currentFile?: string;
  onCancel: () => void;
}) {
  const { t } = useAppTranslation();
  const showsPercent = !batchPhase || batchPhase === "saving";
  return (
    <div className="flex items-center gap-6">
      <div className="min-w-0 flex-1 space-y-2">
        <p role="status" aria-live="polite" className="font-semibold">
          {batchPhase ? t(`translationStart.phase.${batchPhase}`) : t("buttons.translating")}
        </p>
        {batchPhase && <p className="text-sm text-muted-foreground">{t("translationStart.keepOpen")}</p>}
        {showsPercent && <>
          <Progress value={wholeProgress} className="h-2" />
          <div className="flex justify-between gap-4 text-xs text-muted-foreground">
            <span>{t("progress.wholeProgress")} {wholeProgress}%</span>
            <span className="flex min-w-0 gap-2">
              {currentFile && <span className="truncate">{currentFile}</span>}
              <span className="shrink-0">{t(progressLabel)} {progress}%</span>
            </span>
          </div>
        </>}
      </div>
      <div className="flex shrink-0 gap-2">
        <LogButton variant="ghost" size="default" />
        <Button variant="outline" onClick={onCancel}>{t("buttons.cancel")}</Button>
      </div>
    </div>
  );
}
