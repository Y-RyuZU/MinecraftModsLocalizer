"use client";

import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MainLayout } from "@/components/layout/main-layout";
import { useAppStore } from "@/lib/store";
import { ConfigService } from "@/lib/services/config-service";
import { useAppTranslation } from "@/lib/i18n";
import { toast } from "sonner";

// Import tabs
import { ModsTab } from "@/components/tabs/mods-tab";
import { QuestsTab } from "@/components/tabs/quests-tab";
import { GuidebooksTab } from "@/components/tabs/guidebooks-tab";
import { CustomFilesTab } from "@/components/tabs/custom-files-tab";

const tabs = [
  { id: "mods", label: "tabs.mods", Content: ModsTab },
  { id: "quests", label: "tabs.quests", Content: QuestsTab },
  { id: "guidebooks", label: "tabs.guidebooks", Content: GuidebooksTab },
  { id: "custom-files", label: "tabs.customFiles", Content: CustomFilesTab },
];

export default function Home() {
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("mods");
  const { setConfig, isTranslating, isScanning } = useAppStore();
  const { t, ready } = useAppTranslation();
  const [mounted, setMounted] = useState(false);

  // Load configuration on mount
  useEffect(() => {
    setMounted(true);
    const loadConfig = async () => {
      try {
        const config = await ConfigService.load();
        setConfig(config);
      } catch (error) {
        console.error("Failed to load configuration:", error);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadConfig();
  }, [setConfig]);

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-4 animate-in fade-in-0 duration-500">
            <div className="relative">
              <div className="w-12 h-12 border-4 border-primary/20 rounded-full"></div>
              <div className="absolute inset-0 w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
            <p className="text-lg text-muted-foreground">
              {mounted && ready ? t('misc.loading') : 'Loading...'}
            </p>
          </div>
        </div>
      </MainLayout>
    );
  }

  const handleTabChange = (value: string) => {
    if (isTranslating) {
      toast.error(t('errors.translationInProgress'), {
        description: t('errors.cannotSwitchTabs'),
      });
      return;
    }
    if (isScanning) {
      toast.error(t('errors.scanInProgress'), {
        description: t('errors.cannotSwitchTabs'),
      });
      return;
    }
    setActiveTab(value);
  };

  return (
    <MainLayout>
      <Tabs value={activeTab} onValueChange={handleTabChange} className="min-h-0 flex-1 gap-3">
        <TabsList className="h-10 w-full">
          {tabs.map(({ id, label }) => (
            <TabsTrigger key={id} value={id} disabled={(isTranslating || isScanning) && activeTab !== id}>
              {t(label)}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(({ id, Content }) => (
          <TabsContent key={id} value={id} className="flex min-h-0 flex-col">
            <Content />
          </TabsContent>
        ))}
      </Tabs>
    </MainLayout>
  );
}
