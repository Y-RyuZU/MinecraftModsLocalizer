"use client";

import { useAppTranslation } from "@/lib/i18n";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LLMSettings } from "@/components/settings/llm-settings";
import { TranslationSettings } from "@/components/settings/translation-settings";
import { TranslationConnectionSettings } from "@/components/settings/translation-connection-settings";
import { useAppStore } from "@/lib/store";
import { ConfigService } from "@/lib/services/config-service";
import { toast } from "sonner";

export function SettingsDialog() {
  const { t, ready } = useAppTranslation();
  const { config, setConfig, isSettingsOpen: isDialogOpen, setSettingsOpen } = useAppStore();
  const [isSaving, setIsSaving] = useState(false);
  const [originalConfig, setOriginalConfig] = useState(config);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Snapshot on opening so that closing without saving really restores it.
  useEffect(() => {
    if (isDialogOpen) setOriginalConfig(structuredClone(useAppStore.getState().config));
  }, [isDialogOpen]);
  
  // Save settings
  const handleSave = async () => {
    setIsSaving(true);
    
    try {
      await ConfigService.save(config);
      
      // Update the store with the latest config to ensure all components get updated
      const updatedConfig = await ConfigService.getConfig();
      setConfig(updatedConfig);
      
      // Show success feedback
      toast.success(t('settings.saveSuccess'), {
        description: t('settings.saveSuccessDescription'),
      });
      
      setSettingsOpen(false);
    } catch (error) {
      console.error("Failed to save settings:", error);
      toast.error(t('settings.saveError'), {
        description: t('settings.saveErrorDescription'),
      });
    } finally {
      setIsSaving(false);
    }
  };
  
  
  // Reset settings
  const handleReset = async () => {
    try {
      const defaultConfig = await ConfigService.reset();
      setConfig(defaultConfig);
    } catch (error) {
      console.error("Failed to reset settings:", error);
    }
  };
  

  // The AI choice applies at once; only the fields below it need saving.
  const hasChanges = isDialogOpen && JSON.stringify(config) !== JSON.stringify(originalConfig);

  const close = () => {
    setConfig(originalConfig);
    setSettingsOpen(false);
  };

  return (
    <>
      <Button variant="ghost" onClick={() => setSettingsOpen(true)}>
        <Settings aria-hidden />
        {mounted && ready ? t('settings.openSettings') : 'Settings'}
      </Button>

      <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open && !isSaving) close(); }}>
        <DialogContent className="flex h-[85vh] flex-col gap-0 p-0 sm:max-w-3xl">
          <DialogHeader className="px-6 pt-5 pb-3">
            <DialogTitle>{t('cards.settings')}</DialogTitle>
          </DialogHeader>
          <Tabs defaultValue="ai" className="min-h-0 flex-1 gap-0">
            <TabsList className="mx-6 mb-3">
              <TabsTrigger value="ai" className="px-4">{t('plan.settingsTitle')}</TabsTrigger>
              <TabsTrigger value="translation" className="px-4">{t('settings.translationSettings')}</TabsTrigger>
            </TabsList>
            <TabsContent value="ai" className="min-h-0 overflow-y-auto border-t px-6 py-5">
              <TranslationConnectionSettings
                provider={config.llm.provider}
                hasApiKey={Boolean(config.llm.apiKeys?.[config.llm.provider as keyof typeof config.llm.apiKeys] || config.llm.apiKey)}
              >
                <LLMSettings config={config} setConfig={setConfig} />
              </TranslationConnectionSettings>
            </TabsContent>
            <TabsContent value="translation" className="min-h-0 overflow-y-auto border-t px-6 py-5">
              <TranslationSettings config={config} setConfig={setConfig} onReset={handleReset} />
            </TabsContent>
          </Tabs>
          <DialogFooter className="border-t px-6 py-4">
            {hasChanges ? <>
              <Button variant="outline" onClick={close} disabled={isSaving}>{t('buttons.cancel')}</Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? t('settings.saving') : t('settings.saveSettings')}
              </Button>
            </> : <Button onClick={close}>{t('common.close')}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
