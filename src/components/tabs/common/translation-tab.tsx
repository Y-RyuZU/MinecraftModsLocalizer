"use client";

import {useState, useRef, useEffect} from "react";
import { recoveryRead, recoveryWrite, recoveryClearSession } from '@/lib/services/batch-recovery';
import {ConfigService} from "@/lib/services/config-service";
import {DEFAULT_LANGUAGES} from "@/lib/types/llm";
import {ChatGPTConnectionDialog, desktopAvailable, listenForConnectionChange, resolveTranslationConnection, openChatGPTUsage, type AgentProvider, type TranslationConnection} from "@/components/settings/chatgpt-connection";
import {AgentConnectionDialog} from "@/components/settings/agent-connection";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {CircleAlert, CircleCheck, FolderOpen, History, RefreshCw, Search} from "lucide-react";
import {ScanState, type ScanProgress} from "./scan-state";
import {TargetTable, type TargetColumn} from "./target-table";
import {TranslationProgress} from "./translation-progress";
import {StartTranslationDialog} from "./start-translation-dialog";
import {Alert, AlertDescription, AlertTitle} from "@/components/ui/alert";
import {Stepper, type StepState} from "@/components/ui/stepper";
import {CompletionDialog} from "@/components/ui/completion-dialog";
import {TranslationTarget, TranslationResult} from "@/lib/types/minecraft";
import {FileService} from "@/lib/services/file-service";
import {useAppTranslation} from "@/lib/i18n";
import {TargetLanguageSelector} from "@/components/tabs/target-language-selector";
import {TranslationService} from "@/lib/services/translation-service";
import { confirm } from '@tauri-apps/plugin-dialog';
import {invoke} from "@tauri-apps/api/core";
import { normalizeProvider, PROVIDER_DEFINITIONS } from "@/lib/types/config";
import type {AppConfig} from "@/lib/types/config";
import {useAppStore} from "@/lib/store";
import {toast} from "sonner";

const planLabels: Record<TranslationConnection, string> = {
    chatgpt: "plan.label", agy: "plan.agyName", claude: "plan.claudeTitle", api: "settings.apiKey",
};

// Helper function to get the chunk size for a specific tab type
const getChunkSizeForTabType = (config: AppConfig, tabType: 'mods' | 'quests' | 'guidebooks' | 'custom-files'): number => {
    switch (tabType) {
        case 'mods':
            return config.translation.modChunkSize;
        case 'quests':
            return config.translation.questChunkSize;
        case 'guidebooks':
            return config.translation.guidebookChunkSize;
        case 'custom-files':
            // For custom files, use the mod chunk size as a default
            return config.translation.modChunkSize;
        default:
            return 50; // Default chunk size
    }
};

interface RecoverySession {
    id: string; targets: TranslationTarget[]; language: string; directory: string; config: AppConfig;
}

export interface TranslationTabProps {
    // Tab specific configuration
    tabType: 'mods' | 'quests' | 'guidebooks' | 'custom-files';
    setTranslationServiceRef?: (service: TranslationService) => void;
    scanButtonLabel: string;
    scanningLabel: string;
    progressLabel: string;
    noItemsSelectedError: string;
    noItemsFoundLabel: string;
    directorySelectLabel?: string;
    filterPlaceholder?: string;

    // Table configuration
    tableColumns: TargetColumn[];

    // State and handlers
    config: AppConfig;
    getTranslationItemCount?: (targets: TranslationTarget[]) => Promise<number>;
    prepareTranslationTargets?: (targets: TranslationTarget[], language: string) => TranslationTarget[] | Promise<TranslationTarget[]>;
    confirmBeforeTranslate?: (targets: TranslationTarget[], language: string) => boolean | Promise<boolean>;
    translationTargets: TranslationTarget[];
    setTranslationTargets: (targets: TranslationTarget[]) => void;
    updateTranslationTarget: (target: Pick<TranslationTarget, "id" | "path">, selected: boolean) => void;
    isTranslating: boolean;
    progress: number;
    wholeProgress: number;
    setTranslating: (isTranslating: boolean) => void;
    setProgress: (progress: number) => void;
    setWholeProgress: (progress: number) => void;
    setTotalChunks: (totalChunks: number) => void;
    setCompletedChunks: (completedChunks: number) => void;
    addTranslationResult: (result: TranslationResult) => void;
    error: string | null;
    setError: (error: string | null) => void;
    currentJobId: string | null;
    setCurrentJobId: (jobId: string | null) => void;
    isCompletionDialogOpen: boolean;
    setCompletionDialogOpen: (isOpen: boolean) => void;
    setLogDialogOpen: (isOpen: boolean) => void;
    resetTranslationState: () => void;
    
    // Scan progress state
    scanProgress?: ScanProgress;

    // Custom handlers
    onScan: (directory: string, targetLanguage?: string) => Promise<void>;
    onTranslate: (
        selectedTargets: TranslationTarget[],
        targetLanguage: string,
        translationService: TranslationService,
        setCurrentJobId: (jobId: string | null) => void,
        addTranslationResult: (result: TranslationResult) => void,
        selectedDirectory: string,
        sessionId: string
    ) => Promise<void>;
}

export function TranslationTab({
                                   // Tab specific configuration
                                   tabType,
                                   setTranslationServiceRef,
                                   scanButtonLabel,
                                   scanningLabel,
                                   progressLabel,
                                   noItemsSelectedError,
                                   noItemsFoundLabel,
                                   directorySelectLabel = 'buttons.selectProfileDirectory',
                                   filterPlaceholder,

                                   // Table configuration
                                   tableColumns,

                                   // State and handlers
                                   config,
                                   prepareTranslationTargets,
                                   getTranslationItemCount,
                                   confirmBeforeTranslate,
                                   translationTargets,
                                   setTranslationTargets,
                                   updateTranslationTarget,
                                   isTranslating,
                                   progress,
                                   wholeProgress,
                                   setTranslating,
                                   setProgress,
                                   setWholeProgress,
                                   addTranslationResult,
                                   error,
                                   setError,
                                   currentJobId,
                                   setCurrentJobId,
                                   isCompletionDialogOpen,
                                   setCompletionDialogOpen,
                                   setLogDialogOpen,
                                   resetTranslationState,
                                   
                                   // Scan progress state
                                   scanProgress,

                                   // Custom handlers
                                   onScan,
                                   onTranslate
                               }: TranslationTabProps) {
    const [isScanning, setIsScanning] = useState(false);
    const [filterText, setFilterText] = useState("");
    const [tempTargetLanguage, setTempTargetLanguage] = useState<string | null>(null);
    const [translationResults, setTranslationResults] = useState<TranslationResult[]>([]);
    const [totalTargets, setTotalTargets] = useState(0);
    const [preview, setPreview] = useState<{ targets: TranslationTarget[]; language: string; itemCount?: number; recommended: boolean } | null>(null);
    const [isPreparing, setIsPreparing] = useState(false);
    const [isStarting, setIsStarting] = useState(false);
    const startingRef = useRef(false);
    const [useBatch, setUseBatch] = useState(false);
    const [activeBatch, setActiveBatch] = useState(false);
    const [batchPhase, setBatchPhase] = useState('preparing');
    const [pendingRecovery, setPendingRecovery] = useState<RecoverySession | null>(null);
    const [resumeId, setResumeId] = useState<string>();
    const [recoveryLoaded, setRecoveryLoaded] = useState(typeof indexedDB === 'undefined');
    useEffect(() => {
        let active = true;
        if (typeof indexedDB !== 'undefined') void recoveryRead<RecoverySession>(`session:${tabType}`)
            .then(saved => { if (active) { setPendingRecovery(saved ?? null); setRecoveryLoaded(true); } })
            .catch(error => { if (active) setError(String(error)); });
        return () => { active = false; };
    }, [tabType, setError]);
    const {t, i18n} = useAppTranslation();
    const [connection, setConnection] = useState<TranslationConnection>("api");
    const [connectOpen, setConnectOpen] = useState(false);
    const [agentDialog, setAgentDialog] = useState<AgentProvider | null>(null);
    const [planError, setPlanError] = useState<string | null>(null);
    const apiProvider = normalizeProvider(config.llm.provider);
    const savedApiKey = config.llm.apiKeys?.[apiProvider] || config.llm.apiKey || "";

    const resolveConnection = async (): Promise<TranslationConnection> =>
        desktopAvailable() ? resolveTranslationConnection(!!savedApiKey.trim(), apiProvider) : "api";

    /** Opens the matching connection dialog when the selected plan is not signed in. */
    const ensureConnected = async (active: TranslationConnection): Promise<boolean> => {
        if (active === "api") return true;
        if (active === "chatgpt") {
            if (await invoke<boolean>("chatgpt_connected").catch(() => false)) return true;
            setConnectOpen(true);
            return false;
        }
        if (await invoke<boolean>("agent_status", { provider: active }).catch(() => false)) return true;
        setAgentDialog(active);
        return false;
    };

    useEffect(() => {
        if (!desktopAvailable()) return;
        let mounted = true;
        const refresh = () => {
            void resolveTranslationConnection(!!savedApiKey.trim(), apiProvider).then(value => { if (mounted) setConnection(value); });
        };
        refresh();
        const stop = listenForConnectionChange(refresh);
        return () => { mounted = false; stop(); };
    }, [savedApiKey, apiProvider]);

    // Start with the app language as the target; people can still change it.
    useEffect(() => {
        const language = i18n?.resolvedLanguage?.toLowerCase().replace("-", "_");
        const target = language && DEFAULT_LANGUAGES.find(item => item.id === language || item.id.split("_")[0] === language.split("_")[0]);
        if (target) setTempTargetLanguage(current => current ?? target.id);
    }, [i18n?.resolvedLanguage]);
    
    // Get shared profile directory from store
    const profileDirectory = useAppStore(state => state.profileDirectory);
    const setSettingsOpen = useAppStore(state => state.setSettingsOpen);
    const setProfileDirectory = useAppStore(state => state.setProfileDirectory);

    // Reference to the translation service
    const translationServiceRef = useRef<TranslationService | null>(null);
    // Flag to track if translation was cancelled
    const wasCancelledRef = useRef<boolean>(false);

    // Select directory
    const handleSelectDirectory = async () => {
        try {
            const selected = await FileService.openDirectoryDialog(t(directorySelectLabel));

            if (selected) {
                // Validate the directory path
                if (!selected.trim()) {
                    setError(t('errors.invalidDirectory', 'Invalid directory selected'));
                    return;
                }

                // Store the full path including any prefix in shared state
                setProfileDirectory(selected);

                // Clear any previous errors
                setError(null);

                // Log the selection for debugging
                if (process.env.NODE_ENV === 'development') {
                    console.log("Directory selected:", selected);
                }

                // Choosing a folder is the request to see what can be translated.
                await handleScan(selected);
            }
        } catch (error) {
            console.error("Failed to select directory:", error);
            const errorMessage = error instanceof Error ? error.message : String(error);
            setError(`${t('errors.directorySelectionFailed')}: ${errorMessage}`);
            toast.error(t('errors.directorySelectionFailed', 'Failed to select directory'), {
                description: errorMessage
            });
        }
    };

    // Scan for items
    const handleScan = async (directory = profileDirectory) => {
        if (!directory) {
            setError(t('errors.selectProfileDirectoryFirst'));
            toast.error(t('errors.selectProfileDirectoryFirst', 'Please select a profile directory first'));
            return;
        }

        try {
            setIsScanning(true);
            setError(null);
            setTranslationTargets([]);
            setFilterText("");
            setTranslationResults([]);

            await onScan(directory, tempTargetLanguage || undefined);
        } catch (error) {
            console.error(`Failed to scan ${tabType}:`, error);
            const errorMessage = error instanceof Error ? error.message : String(error);
            
            // Check if the error is a translation key with path
            if (errorMessage.startsWith('errors.') && errorMessage.includes(':::')) {
                const [translationKey, path] = errorMessage.split(':::');
                setError(t(translationKey, { path }));
            } else if (errorMessage.startsWith('errors.')) {
                setError(t(errorMessage));
            } else {
                setError(`${t('errors.scanFailed')}: ${errorMessage}`);
                toast.error(t('errors.scanFailed', 'Scan failed'), {
                    description: errorMessage
                });
            }
        } finally {
            setIsScanning(false);
        }
    };

    // Select all items
    const handleSelectAll = (rows: TranslationTarget[], checked: boolean) => {
        const shown = new Set(rows);
        const updatedTargets = translationTargets.map(target => shown.has(target) ? { ...target, selected: checked } : target);

        setTranslationTargets(updatedTargets);
    };

    // Cancel translation
    const handleCancelTranslation = () => {
        // Set cancellation flag
        wasCancelledRef.current = true;
        if (connection === "chatgpt") void invoke("chatgpt_cancel_translation").catch(() => {});
        if (connection === "agy" || connection === "claude") void invoke("agent_cancel", { connection: false }).catch(() => {});

        // Provide immediate UI feedback
        setError(t('info.translationCancelled') || "Translation cancelled by user.");
        setTranslating(false);
        setProgress(0);
        setWholeProgress(0);

        // Stop the current job and every job that has not started
        translationServiceRef.current?.cancel();

        // Clear job reference
        setCurrentJobId(null);
    };

    // Preview does not submit requests or mutate files.
    const handlePreview = async () => {
        if (isPreparing || isTranslating) return;
        setError(null);
        setResumeId(undefined);
        const selected = translationTargets.filter(target => target.selected);
        if (!selected.length) { setError(t(noItemsSelectedError)); return; }
        if (!tempTargetLanguage) { setError(t('errors.noTargetLanguageSelected')); return; }
        if (!profileDirectory) { setError(t('errors.selectProfileDirectoryFirst')); return; }
        setIsPreparing(true);
        try {
            const active = await resolveConnection();
            setConnection(active);
            if (!await ensureConnected(active)) return;
            const targets = prepareTranslationTargets ? await prepareTranslationTargets(selected, tempTargetLanguage) : selected;
            if (!targets.length) { setError(t('errors.allTargetsAlreadyTranslated', { language: languageName(tempTargetLanguage) })); return; }
            // Counting is advisory: unavailable counts never appear as zero.
            const itemCount = getTranslationItemCount ? await getTranslationItemCount(targets).catch(() => undefined) : undefined;
            const recommended = (itemCount ?? 0) >= 100 || targets.length >= 2;
            const provider = normalizeProvider(config.llm.provider);
            let hasPreviousChoice = false;
            try { hasPreviousChoice = localStorage.getItem(`mml.translation-mode.${provider}`) !== null; } catch {}
            const configuredBatch = config.llm.batchApiByProvider?.[provider] ?? false;
            setUseBatch(hasPreviousChoice || configuredBatch ? configuredBatch : recommended);
            setPreview({ targets, language: tempTargetLanguage, itemCount, recommended });
        } catch (error) {
            setError(`${t('errors.translationFailed')}: ${error instanceof Error ? error.message : String(error)}`);
        } finally { setIsPreparing(false); }
    };

    const handleTranslate = async () => {
        if (!preview || startingRef.current) return;
        startingRef.current = true;
        setIsStarting(true);
        try {
            const targetsToTranslate = preview.targets;
            const targetLanguage = preview.language;
            if (confirmBeforeTranslate && !(await confirmBeforeTranslate(targetsToTranslate, targetLanguage))) return;

            // A saved Batch always resumes through the API that accepted it.
            const active = resumeId ? "api" : await resolveConnection();
            if (!await ensureConnected(active)) { setPreview(null); return; }
            const usesPlan = active !== "api";
            const batch = useBatch && !usesPlan;

            // Get provider-specific API key
            const provider = apiProvider;
            let apiKey = usesPlan ? "" : savedApiKey;
            if (!usesPlan && !apiKey.trim()) apiKey = await invoke<string | null>('get_api_key_from_environment', { provider }).catch(() => null) || '';
            if (!usesPlan && !apiKey.trim()) {
                setError(t('errors.apiKeyNotConfigured'));
                setTranslating(false);
                return;
            }
            
            if (!usesPlan) {
                const nextConfig = { ...config, llm: { ...config.llm, batchApiByProvider: { ...config.llm.batchApiByProvider, [provider]: useBatch } } };
                await ConfigService.save(nextConfig);
                useAppStore.getState().setConfig(nextConfig);
                try { localStorage.setItem(`mml.translation-mode.${provider}`, String(useBatch)); } catch {}
            }
            wasCancelledRef.current = false;
            resetTranslationState();
            setTranslating(true);
            setProgress(0);
            setWholeProgress(0);
            setError(null);
            setPlanError(null);
            setActiveBatch(batch);
            setBatchPhase('preparing');
            setPreview(null);

            const sessionId = resumeId || await invoke<string>('generate_session_id');
            if (batch && typeof indexedDB !== 'undefined') {
                const safeConfig = { ...config, llm: { ...config.llm, apiKey: '', apiKeys: {} } };
                const saved = { id: sessionId, targets: targetsToTranslate, language: targetLanguage, directory: profileDirectory, config: safeConfig };
                await recoveryWrite(`session:${tabType}`, saved);
                setPendingRecovery(saved);
            }
            // Create a translation service
            const translationService = new TranslationService({
                recoverySessionId: batch && typeof indexedDB !== 'undefined' ? sessionId : undefined,
                onBatchProgress: ({ status }) => setBatchPhase(
                    ['submitting', 'validating', 'saving'].includes(status) ? status : 'processing'
                ),
                llmConfig: {
                    provider: active === "api" ? provider : active,
                    useBatchApi: batch,
                    systemPrompt: config.llm.systemPrompt,
                    userPrompt: config.llm.userPrompt,
                    temperature: config.llm.temperature,
                    apiKey: apiKey,
                    baseUrl: config.llm.baseUrl,
                    model: config.llm.model,
                },
                chunkSize: getChunkSizeForTabType(config, tabType),
                promptTemplate: config.llm.promptTemplate,
                maxRetries: config.llm.maxRetries,
                // Token-based chunking configuration
                useTokenBasedChunking: config.translation.useTokenBasedChunking,
                maxTokensPerChunk: config.translation.maxTokensPerChunk,
                fallbackToEntryBased: config.translation.fallbackToEntryBased
                // Remove onProgress callback to prevent duplicate updates
                // Progress is now handled directly by translation-runner.ts
            });

            // Store the translation service in the ref
            translationServiceRef.current = translationService;
            if (typeof setTranslationServiceRef === "function") {
                setTranslationServiceRef(translationService);
            }

            // Use the profile directory path directly
            const actualPath = profileDirectory || "";

            // Generate a unique session ID for this translation job


            // Create a new logs directory for the entire translation session
            try {
                // Clear log viewer for new session (file logs from previous sessions are preserved)
                await invoke('clear_logs');

                // Create a new logs directory using the session ID for uniqueness
                // Use the shared profile directory
                const minecraftDir = actualPath;
                
                const logsDir = await invoke<string>('create_logs_directory_with_session', {
                    minecraftDir: minecraftDir,
                    sessionId: sessionId
                });

                // Also create the temp directory with the same session ID for consistency
                const tempDir = await invoke<string>('create_temp_directory_with_session', {
                    minecraftDir: minecraftDir,
                    sessionId: sessionId
                });

                await invoke('log_translation_process', {message: `Created unique session directory: ${logsDir}`});
                await invoke('log_translation_process', {message: `Created temporary directory: ${tempDir}`});
                await invoke('log_translation_process', {message: `Starting translation session ${sessionId} for ${targetsToTranslate.length} ${tabType} to ${targetLanguage}`});
            } catch (error) {
                console.error('Failed to create logs directory:', error);
                // Continue with translation even if log directory creation fails
            }

            // Clear previous results and set total targets
            setTranslationResults([]);
            setTotalTargets(targetsToTranslate.length);

            // Create a wrapper for addTranslationResult to collect results locally
            const savedResults: TranslationResult[] = [];
            const collectResults = (result: TranslationResult) => {
                savedResults.push(result);
                if (batch) setBatchPhase("saving");
                if (result.errorCode && !result.errorCode.endsWith("_cancelled")) setPlanError(result.errorCode);
                setTranslationResults(prev => [...prev, result]);
                addTranslationResult({ ...result, sessionId });
            };

            // Await completion while React remains responsive.
            await onTranslate(
                targetsToTranslate,
                targetLanguage,
                translationService,
                setCurrentJobId,
                collectResults,
                actualPath,
                sessionId
            ).then(async () => {
                if (batch && !wasCancelledRef.current && savedResults.length > 0 && savedResults.every(result => result.success) && typeof indexedDB !== 'undefined') {
                    await recoveryClearSession(`session:${tabType}`, sessionId);
                    setPendingRecovery(null);
                    setResumeId(undefined);
                }
            }).catch((error: unknown) => {
                wasCancelledRef.current = true;
                setError(`${t('errors.translationFailed')}: ${error instanceof Error ? error.message : String(error)}`);
                setTranslating(false);
            }).finally(() => {
                setTranslating(false);
                // Show completion dialog only if translation was not cancelled
                if (!wasCancelledRef.current) {
                    setTimeout(() => {
                        setCompletionDialogOpen(true);
                    }, 500); // Small delay to ensure UI updates are complete
                }
            });

        } catch (error) {
            console.error(`Failed to translate ${tabType}:`, error);
            setError(`${t('errors.translationFailed')}: ${error instanceof Error ? error.message : String(error)}`);
            setTranslating(false);
        } finally {
            startingRef.current = false;
            setIsStarting(false);
        }
    };

    const previewUsesPlan = connection !== "api" && !resumeId;
    const apiLabel = `${PROVIDER_DEFINITIONS[apiProvider].name} · ${config.llm.model ?? ""}`;
    const isBusy = isScanning || isPreparing || isStarting || isTranslating;
    const selectedCount = translationTargets.filter(target => target.selected).length;
    const languageName = (id?: string) => config.translation.additionalLanguages?.find(lang => lang.id === id)?.name
        ?? DEFAULT_LANGUAGES.find(lang => lang.id === id)?.name ?? id;

    const isTranslated = !isTranslating && translationResults.some(result => result.success);
    const step = isTranslated ? 3 : isTranslating || preview ? 2 : translationTargets.length > 0 && !isScanning ? 1 : 0;
    const stepState = (index: number): StepState =>
        index < step ? "done" : index > step ? "upcoming" : isScanning || isTranslating ? "busy" : "current";

    return (
        <div className="flex min-h-0 flex-1 flex-col rounded-xl border bg-card shadow-sm">
            <Stepper
                label={t('workspace.steps')}
                className="border-b px-4 py-3"
                steps={['workspace.stepFolder', 'workspace.stepSelect', 'workspace.stepTranslate', 'translationStart.nextSteps']
                    .map((key, index) => ({ title: t(key), state: stepState(index) }))}
            />
            {profileDirectory && (
                <div className="flex items-center gap-2 border-b px-4 py-1.5">
                    <FolderOpen className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-sm" title={profileDirectory}>{profileDirectory}</span>
                    <Button variant="outline" size="sm" onClick={handleSelectDirectory} disabled={isBusy}>{t('workspace.change')}</Button>
                    {translationTargets.length > 0 && (
                        <Button variant="outline" size="sm" onClick={() => handleScan()} disabled={isBusy}>
                            <RefreshCw aria-hidden />{t('workspace.rescan')}
                        </Button>
                    )}
                </div>
            )}

            {error && (
                <div className="px-4 pt-3">
                    <Alert variant="destructive"><CircleAlert aria-hidden /><AlertDescription>{error}</AlertDescription></Alert>
                </div>
            )}

            {isTranslated && !isScanning && (
                <div className="px-4 pt-3">
                    <Alert className="flex items-center gap-3 border-primary bg-primary/8 py-2">
                        <CircleCheck className="shrink-0 translate-y-0 text-primary" aria-hidden />
                        <AlertTitle className="flex-1">{t('completion.completed')}</AlertTitle>
                        <Button variant="outline" size="sm" onClick={() => setCompletionDialogOpen(true)}>{t('workspace.showNextSteps')}</Button>
                    </Alert>
                </div>
            )}

            {pendingRecovery && !isTranslating && <div className="m-4 space-y-2 rounded-lg border border-primary p-4">
                <p className="flex items-center gap-2 font-medium"><History className="size-4" aria-hidden />{t('batchRecovery.available')}</p>
                <p className="text-xs text-muted-foreground break-all">{pendingRecovery.directory} · {pendingRecovery.language} · {pendingRecovery.config.llm.model}</p>
                <Button className="mr-2" disabled={isStarting} onClick={() => {
                    const restored = { ...pendingRecovery.config, llm: { ...pendingRecovery.config.llm, apiKey: config.llm.apiKey, apiKeys: config.llm.apiKeys } };
                    useAppStore.getState().setConfig(restored);
                    useAppStore.getState().setProfileDirectory(pendingRecovery.directory);
                    setResumeId(pendingRecovery.id);
                    setUseBatch(true);
                    setPreview({ targets: pendingRecovery.targets, language: pendingRecovery.language, recommended: true });
                }}>{t('batchRecovery.resume')}</Button>
                <Button variant="outline" disabled={isStarting} onClick={async () => {
                    try {
                        if (!await confirm(t('batchRecovery.discardWarning'), { kind: 'warning' })) return;
                        await recoveryClearSession(`session:${tabType}`, pendingRecovery.id);
                        setPendingRecovery(null);
                        setResumeId(undefined);
                    } catch (error) { setError(String(error)); }
                }}>{t('batchRecovery.discard')}</Button>
                <p className="text-xs text-muted-foreground">{t('batchRecovery.newRun')}</p>
            </div>}
            {translationTargets.length > 0 && !isScanning ? <>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                    <p className="text-sm font-medium">{t('workspace.selected', { selected: selectedCount, total: translationTargets.length })}</p>
                    {filterPlaceholder && (
                        <div className="relative w-64">
                            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                            <Input
                                placeholder={t(filterPlaceholder)}
                                className="pl-8"
                                disabled={isBusy}
                                value={filterText}
                                onChange={(e) => setFilterText(e.target.value)}
                            />
                        </div>
                    )}
                </div>
                <TargetTable
                    targets={translationTargets}
                    columns={tableColumns}
                    filterText={filterText}
                    targetLanguage={tempTargetLanguage ?? ''}
                    disabled={isBusy}
                    onToggle={updateTranslationTarget}
                    onToggleAll={handleSelectAll}
                    onUpdate={(target, patch) => setTranslationTargets(translationTargets.map(item =>
                        item.id === target.id && item.path === target.path ? { ...item, ...patch } : item))}
                />
            </> : (
                <ScanState
                    hasDirectory={!!profileDirectory}
                    isScanning={isScanning}
                    scanProgress={scanProgress}
                    customFiles={tabType === 'custom-files'}
                    scanningLabel={scanningLabel}
                    emptyLabel={noItemsFoundLabel}
                    selectLabel={directorySelectLabel}
                    scanLabel={scanButtonLabel}
                    disabled={isBusy}
                    onSelect={handleSelectDirectory}
                    onScan={() => handleScan()}
                />
            )}

            <div className="rounded-b-xl border-t bg-muted/50 px-4 py-3">
                {isTranslating ? (
                    <TranslationProgress
                        batchPhase={activeBatch ? batchPhase : undefined}
                        progressLabel={progressLabel}
                        progress={progress}
                        wholeProgress={wholeProgress}
                        currentFile={translationServiceRef.current?.getJob(currentJobId || '')?.currentFileName}
                        onCancel={handleCancelTranslation}
                    />
                ) : (
                    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                        <div className="w-56 space-y-1">
                            <p className="text-xs text-muted-foreground">{t('tabs.targetLanguage')}</p>
                            <TargetLanguageSelector
                                labelKey="tabs.targetLanguage"
                                availableLanguages={config.translation.additionalLanguages?.map(({ id, name }) => ({ id, code: id, name })) || []}
                                selectedLanguage={tempTargetLanguage}
                                globalLanguage=""
                                onLanguageChange={setTempTargetLanguage}
                            />
                        </div>
                        <div className="min-w-0 space-y-1">
                            <p className="text-xs text-muted-foreground">{t('workspace.ai')}</p>
                            <div className="flex h-9 items-center gap-2">
                                <span className="truncate text-sm font-medium">{connection === "api" ? apiLabel : t(planLabels[connection])}</span>
                                <Button variant="outline" size="sm" disabled={isBusy} onClick={() => setSettingsOpen(true)}>{t('workspace.change')}</Button>
                            </div>
                        </div>
                        <Button
                            size="lg"
                            className="ml-auto min-w-40"
                            onClick={handlePreview}
                            disabled={isBusy || !recoveryLoaded || !!pendingRecovery || selectedCount === 0}
                        >
                            {isPreparing ? t('translationStart.preparing') : t('buttons.translate')}
                        </Button>
                    </div>
                )}
            </div>

            <StartTranslationDialog
                open={!!preview}
                count={preview?.targets.length ?? 0}
                language={languageName(preview?.language)}
                itemCount={preview?.itemCount}
                aiLabel={previewUsesPlan ? t(planLabels[connection]) : apiLabel}
                hint={tabType === 'mods' ? t('plan.packHint') : undefined}
                batch={previewUsesPlan ? undefined : { enabled: useBatch, recommended: !!preview?.recommended, locked: !!resumeId, onChange: setUseBatch }}
                error={error}
                isStarting={isStarting}
                onStart={handleTranslate}
                onClose={() => setPreview(null)}
            />

            <ChatGPTConnectionDialog open={connectOpen} onOpenChange={setConnectOpen} onStart={() => { void handlePreview(); }} />
            {agentDialog && <AgentConnectionDialog provider={agentDialog} onClose={() => setAgentDialog(null)} />}

            {/* Completion Dialog */}
            <CompletionDialog
                open={isCompletionDialogOpen}
                onOpenChange={setCompletionDialogOpen}
                results={translationResults}
                hasError={!!error}
                planError={planError}
                onManagePlan={() => {
                    if (planError === "chatgpt_usage_limit") { void openChatGPTUsage().catch(() => {}); return; }
                    setCompletionDialogOpen(false);
                    if (connection === "chatgpt") setConnectOpen(true);
                    else if (connection !== "api") setAgentDialog(connection);
                }}
                totalItems={totalTargets}
                completedItems={translationResults.length}
                translationType={tabType}
                onViewLogs={() => setLogDialogOpen(true)}
                onFinalize={resetTranslationState}
            />
        </div>
    );
}
