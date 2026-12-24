import { useTranslationCloseGuard } from '@/lib/hooks/use-translation-close-guard';
import React, { useState } from 'react';
import { ThemeProvider } from '@/components/theme/theme-provider';
import { LogDialog } from '@/components/ui/log-dialog';
import { TranslationHistoryDialog } from '@/components/ui/translation-history-dialog';
import { DebugLogDialog } from '@/components/debug-log-dialog';
import { Header } from './header';
import { useAppStore } from '@/lib/store';

interface MainLayoutProps {
  children: React.ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  useTranslationCloseGuard();
  const isLogDialogOpen = useAppStore((state) => state.isLogDialogOpen);
  const setLogDialogOpen = useAppStore((state) => state.setLogDialogOpen);
  const [isHistoryDialogOpen, setHistoryDialogOpen] = useState(false);
  const [isDebugLogDialogOpen, setDebugLogDialogOpen] = useState(false);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <div className="flex h-screen flex-col bg-background">
        {/* Log Dialog */}
        <LogDialog 
          open={isLogDialogOpen} 
          onOpenChange={setLogDialogOpen} 
        />
        {/* History Dialog */}
        <TranslationHistoryDialog
          open={isHistoryDialogOpen}
          onOpenChange={setHistoryDialogOpen}
        />
        {/* Debug Log Dialog */}
        <DebugLogDialog
          open={isDebugLogDialogOpen}
          onOpenChange={setDebugLogDialogOpen}
        />
        {/* Header */}
        <Header 
          onDebugLogClick={() => setDebugLogDialogOpen(true)}
          onHistoryClick={() => setHistoryDialogOpen(true)}
        />
        <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-6 py-4 2xl:max-w-[1600px]">{children}</main>
      </div>
    </ThemeProvider>
  );
}
