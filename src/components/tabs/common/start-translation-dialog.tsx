import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Info } from "lucide-react";
import { useAppTranslation } from "@/lib/i18n";

/** Last check before anything is sent. The Batch choice only exists for API keys. */
export function StartTranslationDialog({ open, count, language, itemCount, aiLabel, hint, batch, error, isStarting, onStart, onClose }: {
  open: boolean;
  count: number;
  language?: string;
  itemCount?: number;
  aiLabel: string;
  hint?: string;
  batch?: { enabled: boolean; recommended: boolean; locked: boolean; onChange: (enabled: boolean) => void };
  error: string | null;
  isStarting: boolean;
  onStart: () => void;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <Dialog open={open} onOpenChange={value => { if (!value && !isStarting) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("translationStart.title")}</DialogTitle>
          <DialogDescription className="text-base text-foreground">{t("translationStart.summary", { count, language })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1 text-sm text-muted-foreground">
            <p>{t("workspace.ai")}: {aiLabel}</p>
            {itemCount !== undefined && <p>{t("translationStart.items", { count: itemCount })}</p>}
          </div>
          {batch && <>
            <div className="space-y-2">
              <p id="translation-method" className="text-sm font-medium">{t("translationStart.method")}</p>
              <RadioGroup aria-labelledby="translation-method" value={batch.enabled ? "batch" : "standard"} disabled={isStarting || batch.locked}
                onValueChange={value => batch.onChange(value === "batch")}>
                {(["batch", "standard"] as const).map(value => (
                  <FieldLabel key={value}>
                    <Field orientation="horizontal">
                      <RadioGroupItem value={value} />
                      <FieldContent>
                        <FieldTitle>
                          {t(`translationStart.${value}`)}
                          {value === "batch" && batch.recommended && <Badge>{t("translationStart.recommended")}</Badge>}
                        </FieldTitle>
                        <FieldDescription>{t(`translationStart.${value}Hint`)}</FieldDescription>
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            </div>
            {batch.enabled && <Alert><Info aria-hidden /><AlertDescription>{t("translationStart.keepOpen")}</AlertDescription></Alert>}
            <p className="text-xs text-muted-foreground">{t("translationStart.remember")}</p>
          </>}
          {hint && <Alert><Info aria-hidden /><AlertDescription>{hint}</AlertDescription></Alert>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={isStarting} onClick={onClose}>{t("buttons.cancel")}</Button>
          <Button disabled={isStarting} onClick={onStart}>{t(isStarting ? "translationStart.preparing" : "translationStart.start")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
