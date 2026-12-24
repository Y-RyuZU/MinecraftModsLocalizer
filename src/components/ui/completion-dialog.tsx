import { invoke } from "@tauri-apps/api/core";
import { toast } from "sonner";
import React, { useState } from 'react';
import { VerticalStepper } from './stepper';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './dialog';
import { Button } from './button';
import { Input } from './input';
import { useAppTranslation } from '@/lib/i18n';
import { CheckCircle, XCircle, AlertTriangle, Search } from 'lucide-react';
import { TranslationResult } from '@/lib/types/minecraft';
import { useAppStore } from '@/lib/store';

interface CompletionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  results: TranslationResult[];
  hasError: boolean;
  planError?: string | null;
  onManagePlan?: () => void;
  totalItems?: number;
  completedItems?: number;
  translationType: string;
  onViewLogs?: () => void;
  onFinalize?: () => void;
}

export function CompletionDialog({
  open,
  onOpenChange,
  results,
  hasError,
  planError,
  onManagePlan,
  translationType,
  onViewLogs,
  onFinalize
}: CompletionDialogProps) {
  const { t } = useAppTranslation();
  const [filterText, setFilterText] = useState("");
  const saveResultsToHistory = useAppStore((state) => state.saveResultsToHistory);

  // Count successful and failed results based on the success field
  const successfulResults = results.filter(r => r.success);
  const failedResults = results.filter(r => !r.success);
  const successCount = successfulResults.length;
  const failureCount = failedResults.length;
  const resourcePackPath = translationType === "mods" ? successfulResults[0]?.outputPath : undefined;
  const resourcePackName = resourcePackPath?.split(/[/\\\\]/).filter(Boolean).at(-1);

  // Filter results for search
  const filteredResults = results.filter(result => 
    !filterText || 
    result.id.toLowerCase().includes(filterText.toLowerCase()) ||
    (result.displayName && result.displayName.toLowerCase().includes(filterText.toLowerCase()))
  );


  const outputPaths = [...new Set(successfulResults.map(result => result.outputPath).filter(Boolean))];
  const openOutput = async (path: string) => {
    try { await invoke('open_output_directory', { path }); }
    catch { toast.error(t('translationStart.openFailed')); }
  };

  const getStatusIcon = () => {
    if ((hasError || failureCount > 0) && successCount === 0) {
      return <XCircle className="size-7 text-destructive" />;
    } else if (failureCount > 0 && successCount > 0) {
      return <AlertTriangle className="size-7 text-amber-600 dark:text-amber-400" />;
    } else {
      return <CheckCircle className="size-7 text-primary" />;
    }
  };

  const getStatusTitle = () => {
    if ((hasError || failureCount > 0) && successCount === 0) {
      return t('completion.failed');
    } else if (failureCount > 0 && successCount > 0) {
      return t('completion.partiallyCompleted');
    } else {
      return t('completion.completed');
    }
  };

  const getStatusMessage = () => {
    // Translate the type name
    const translatedType = t(`tabs.${translationType === 'custom-files' ? 'customFiles' : translationType}`);
    
    if ((hasError || failureCount > 0) && successCount === 0) {
      return t('completion.failedMessage', { type: translatedType });
    } else if (failureCount > 0 && successCount > 0) {
      return t('completion.partialMessage', {
        completed: successCount,
        total: successCount + failureCount,
        type: translatedType
      });
    } else {
      return t('completion.successMessage', {
        count: successCount,
        type: translatedType
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {getStatusIcon()}
            {getStatusTitle()}
          </DialogTitle>
        </DialogHeader>
        
        <div className="py-4 space-y-4">
          <p>
            {getStatusMessage()}
          </p>
          {planError && (
            <div role="alert" className="space-y-2 rounded border p-3 text-sm">
              <p>{t({
                chatgpt_usage_limit: "plan.limit", chatgpt_reconnect: "plan.reconnect", chatgpt_permission: "plan.reconnect",
                agent_usage_limit: "plan.agentLimit", agy_credits_enabled: "plan.agyCredits", agy_account_required: "plan.agyAccount",
                agent_model_unavailable: "plan.hydrogenUnavailable", chatgpt_models: "plan.lunaUnavailable",
                chatgpt_unavailable: "plan.unavailable", claude_unavailable: "plan.unavailable", chatgpt_not_eligible: "plan.notEligible",
                agy_check_settings: "plan.agyAccount", agent_input_too_large: "plan.agentLarge", agent_auth: "plan.agentConnectionFailed",
              }[planError as string] ?? (/^(Invalid|Translation response)/.test(planError) ? "plan.invalidAnswer" : "plan.agentTranslationFailed"))}</p>
              {onManagePlan && /^(chatgpt_usage_limit|chatgpt_reconnect|chatgpt_permission|agent_auth)$/.test(planError) && (
                <Button variant="outline" onClick={onManagePlan}>{t(planError === "chatgpt_usage_limit" ? "plan.usage" : "plan.connect")}</Button>
              )}
            </div>
          )}
          
          {successCount > 0 && (
            <section className="space-y-3">
              <h4 className="text-base font-semibold">{t('translationStart.nextSteps')}</h4>
              {resourcePackName && <div className="space-y-2 text-sm">
                <p>{t("plan.packCreated", { name: resourcePackName })}</p>
                <VerticalStepper className="pt-1" steps={[
                  { title: t("plan.packStepOne"), state: "todo" },
                  { title: t("plan.packStepTwo", { name: resourcePackName }), state: "todo" },
                  { title: t("plan.packStepThree"), state: "todo" },
                ]} />
              </div>}
              {!resourcePackName && <p className="text-sm text-muted-foreground">{t(
                translationType === 'mods' ? 'translationStart.modsNext' :
                translationType === 'quests' ? 'translationStart.questsNext' :
                translationType === 'guidebooks' ? 'translationStart.guidebooksNext' : 'translationStart.customNext'
              )}</p>}
              <div className="max-h-28 overflow-y-auto space-y-2">
                {outputPaths.map(path => <div key={path} className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => openOutput(path)}>{t('translationStart.openOutput')}</Button>
                  <span className="truncate text-xs text-muted-foreground" title={path}>{path}</span>
                </div>)}
              </div>
            </section>
          )}

          {results.length > 0 && (
            <details className="rounded-lg border" open={failureCount > 0}>
              <summary className="px-4 py-3 text-sm font-medium">
                {t('completion.results')} · {t('completion.successful')} {successCount} / {t('completion.failed')} {failureCount}
              </summary>
              <div className="space-y-2 border-t p-4">
                <div className="relative w-[250px] 2xl:w-[350px]">
                  <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder={t('completion.searchResults', 'Search results...')}
                    className="pl-8 w-full h-8"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                  />
                </div>
              <div className="max-h-32 2xl:max-h-40 overflow-y-auto border rounded p-2 2xl:p-3">
                {filteredResults.length > 0 ? (
                  filteredResults.map((result, index) => (
                    <div key={index} className="flex items-center gap-2 2xl:gap-3 text-sm 2xl:text-base">
                      {result.success ? (
                        <CheckCircle className="h-4 w-4 text-primary flex-shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-destructive flex-shrink-0" />
                      )}
                      <span className={result.success ? '' : 'text-destructive'}>
                        {result.displayName || result.id}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-sm text-muted-foreground text-center py-2">
                    {filterText ? t('completion.noResultsFound', 'No results found') : t('completion.noResults', 'No results')}
                  </div>
                )}
              </div>
              </div>
            </details>
          )}
          
          {hasError && (
            <div className="bg-destructive/20 text-destructive p-3 2xl:p-4 rounded text-sm 2xl:text-base">
              {t('completion.errorHint')}
            </div>
          )}
        </div>
        
        <DialogFooter className="flex justify-between">
          {onViewLogs && (
            <Button variant="outline" onClick={onViewLogs}>
              {t('completion.viewLogs')}
            </Button>
          )}
          <Button onClick={() => {
            saveResultsToHistory();
            onOpenChange(false);
            onFinalize?.();
          }}>
            {t('common.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}