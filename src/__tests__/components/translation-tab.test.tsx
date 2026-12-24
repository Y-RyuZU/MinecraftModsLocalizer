import { describe, it, expect, beforeEach, vi, Mock } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TranslationTab, TranslationTabProps } from '@/components/tabs/common/translation-tab';
import { TranslationService } from '@/lib/services/translation-service';
import { ConfigService } from "@/lib/services/config-service";
import { FileService } from '@/lib/services/file-service';
import { useAppStore } from '@/lib/store';
import { recoveryRead, recoveryWrite } from '@/lib/services/batch-recovery';
import { AppConfig } from '@/lib/types/config';

vi.mock("@/lib/services/config-service", () => ({ ConfigService: { save: vi.fn().mockResolvedValue(undefined) } }));

vi.mock('@/lib/services/batch-recovery', async importOriginal => ({
    ...await importOriginal<typeof import('@/lib/services/batch-recovery')>(),
    recoveryRead: vi.fn().mockResolvedValue(undefined), recoveryWrite: vi.fn().mockResolvedValue(undefined), recoveryRemove: vi.fn().mockResolvedValue(undefined), recoveryClearSession: vi.fn().mockResolvedValue(undefined)
}));
// Mock dependencies
vi.mock('@/lib/services/file-service');
vi.mock('@/lib/services/translation-service');
vi.mock('@tauri-apps/api/core', () => ({
    invoke: vi.fn()
}));
vi.mock('@/lib/i18n', () => ({
    useAppTranslation: () => ({ t: (key: string) => key })
}));

describe('TranslationTab', () => {
    let defaultProps: TranslationTabProps;
    let mockOnScan: Mock;
    let mockOnTranslate: Mock;
    let mockSetTranslationTargets: Mock;
    let mockUpdateTranslationTarget: Mock;
    let mockSetTranslating: Mock;
    let mockSetProgress: Mock;
    let mockSetWholeProgress: Mock;
    let mockSetTotalChunks: Mock;
    let mockSetCompletedChunks: Mock;
    let mockAddTranslationResult: Mock;
    let mockSetError: Mock;
    let mockSetCurrentJobId: Mock;
    let mockSetCompletionDialogOpen: Mock;
    let mockSetLogDialogOpen: Mock;
    let mockResetTranslationState: Mock;
    let mockSetTranslationServiceRef: Mock;

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        vi.unstubAllGlobals();
        vi.mocked(recoveryRead).mockResolvedValue(undefined);
        useAppStore.setState({ profileDirectory: '' });

        // Setup mock functions
        mockOnScan = vi.fn();
        mockOnTranslate = vi.fn().mockResolvedValue(undefined);
        mockSetTranslationTargets = vi.fn();
        mockUpdateTranslationTarget = vi.fn();
        mockSetTranslating = vi.fn();
        mockSetProgress = vi.fn();
        mockSetWholeProgress = vi.fn();
        mockSetTotalChunks = vi.fn();
        mockSetCompletedChunks = vi.fn();
        mockAddTranslationResult = vi.fn();
        mockSetError = vi.fn();
        mockSetCurrentJobId = vi.fn();
        mockSetCompletionDialogOpen = vi.fn();
        mockSetLogDialogOpen = vi.fn();
        mockResetTranslationState = vi.fn();
        mockSetTranslationServiceRef = vi.fn();

        // Setup default props
        const mockConfig: AppConfig = {
            llm: {
                provider: 'openai',
                apiKey: 'test-key',
                model: 'gpt-4',
                baseUrl: 'https://api.openai.com',
                promptTemplate: 'default',
                maxRetries: 3
            },
            translation: {
                targetLanguage: 'ja_jp',
                additionalLanguages: [
                    { id: 'ja_jp', name: 'Japanese' },
                    { id: 'ko_kr', name: 'Korean' }
                ],
                modChunkSize: 50,
                questChunkSize: 30,
                guidebookChunkSize: 40,
                useTokenBasedChunking: false,
                maxTokensPerChunk: 1000,
                fallbackToEntryBased: true
            },
            paths: {
                minecraftDir: '/minecraft'
            }
        };

        defaultProps = {
            tabType: 'mods',
            setTranslationServiceRef: mockSetTranslationServiceRef,
            scanButtonLabel: 'buttons.scanMods',
            scanningLabel: 'buttons.scanning',
            progressLabel: 'progress.translatingMods',
            noItemsSelectedError: 'errors.noModsSelected',
            noItemsFoundLabel: 'tables.noModsFound',
            directorySelectLabel: 'buttons.selectProfileDirectory',
            filterPlaceholder: 'filters.filterMods',
            tableColumns: [
                { key: 'name', label: 'tables.modName' },
                { key: 'id', label: 'tables.modId' },
                { key: 'version', label: 'tables.version' }
            ],
            config: mockConfig,
            translationTargets: [],
            setTranslationTargets: mockSetTranslationTargets,
            updateTranslationTarget: mockUpdateTranslationTarget,
            isTranslating: false,
            progress: 0,
            wholeProgress: 0,
            setTranslating: mockSetTranslating,
            setProgress: mockSetProgress,
            setWholeProgress: mockSetWholeProgress,
            setTotalChunks: mockSetTotalChunks,
            setCompletedChunks: mockSetCompletedChunks,
            addTranslationResult: mockAddTranslationResult,
            error: null,
            setError: mockSetError,
            currentJobId: null,
            setCurrentJobId: mockSetCurrentJobId,
            isCompletionDialogOpen: false,
            setCompletionDialogOpen: mockSetCompletionDialogOpen,
            setLogDialogOpen: mockSetLogDialogOpen,
            resetTranslationState: mockResetTranslationState,
            onScan: mockOnScan,
            onTranslate: mockOnTranslate
        };

        // Mock FileService
        (FileService.openDirectoryDialog as Mock).mockResolvedValue('/test/directory');
    });

    async function openPreview(props: Partial<TranslationTabProps> = {}) {
        useAppStore.setState({ profileDirectory: '/test/minecraft' });
        render(<TranslationTab {...defaultProps} translationTargets={[{ id: 'quest', name: 'en_us.snbt', type: 'ftb', path: '/test/en_us.snbt', selected: true }]} {...props} />);
        const user = userEvent.setup();
        await user.click(screen.getByRole('combobox'));
        await user.click(screen.getByRole('option', { name: 'Japanese (ja_jp)' }));
        await user.click(screen.getByText('buttons.translate'));
        await screen.findByRole('dialog');
        return user;
    }

    it('recommends Batch for a large quest file without sending or saving anything before confirmation', async () => {
        const user = await openPreview({ tabType: 'quests', getTranslationItemCount: async () => 1200 });
        expect(screen.getByRole('radio', { name: /translationStart.batch/ })).toBeChecked();
        expect(screen.getByText('translationStart.keepOpen')).toBeVisible();
        expect(mockOnTranslate).not.toHaveBeenCalled();
        expect(ConfigService.save).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: 'buttons.cancel' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(mockOnTranslate).not.toHaveBeenCalled();
    });

    it.each(['mods', 'quests'] as const)('defaults to Batch for two %s targets', async (tabType) => {
        await openPreview({ tabType, translationTargets: ['one', 'two'].map(id => ({ id, name: id, type: 'ftb', path: `/test/${id}`, selected: true })) });
        expect(screen.getByRole('radio', { name: /translationStart.batch/ })).toBeChecked();
        expect(mockOnTranslate).not.toHaveBeenCalled();
    });

    it('defaults to standard for one small target', async () => {
        await openPreview({ getTranslationItemCount: async () => 10 });
        expect(screen.getByRole('radio', { name: /translationStart.standard/ })).toBeChecked();
    });

    it('remembers a deliberate standard choice even for large quests', async () => {
        localStorage.setItem('mml.translation-mode.openai', 'false');
        await openPreview({ tabType: 'quests', getTranslationItemCount: async () => 1200 });
        expect(screen.getByRole('radio', { name: /translationStart.standard/ })).toBeChecked();
    });

    it('uses and saves the mode selected at the point of translation', async () => {
        const user = await openPreview({ tabType: 'quests', getTranslationItemCount: async () => 1200 });
        await user.click(screen.getByRole('button', { name: 'translationStart.start' }));
        await waitFor(() => expect(mockOnTranslate).toHaveBeenCalledTimes(1));
        expect(TranslationService).toHaveBeenCalledWith(expect.objectContaining({ llmConfig: expect.objectContaining({ useBatchApi: true }) }));
        expect(ConfigService.save).toHaveBeenCalledWith(expect.objectContaining({ llm: expect.objectContaining({ batchApiByProvider: { openai: true } }) }));
        expect(localStorage.getItem('mml.translation-mode.openai')).toBe('true');
    });

    describe('Initial rendering', () => {
        it('offers choosing a folder as the only next step at first', () => {
            render(<TranslationTab {...defaultProps} />);

            expect(screen.getByText('workspace.chooseGame')).toBeInTheDocument();
            expect(screen.getByText('buttons.selectProfileDirectory')).toBeEnabled();
            expect(screen.queryByText('buttons.scanMods')).not.toBeInTheDocument();
            expect(screen.getByText('buttons.translate')).toBeDisabled();
        });

        it('should render table with correct columns once there are targets', () => {
            render(<TranslationTab {...defaultProps} translationTargets={[{ id: 'a', name: 'A', type: 'mod', path: '/a', selected: true }]} />);

            expect(screen.getByText('tables.modName')).toBeInTheDocument();
            expect(screen.getByText('tables.modId')).toBeInTheDocument();
            expect(screen.getByText('tables.version')).toBeInTheDocument();
        });

        it('should disable translate when nothing is selected', () => {
            render(<TranslationTab {...defaultProps} translationTargets={[{ id: 'a', name: 'A', type: 'mod', path: '/a', selected: false }]} />);

            expect(screen.getByText('buttons.translate')).toBeDisabled();
        });

        it('should disable translate button when no targets', () => {
            render(<TranslationTab {...defaultProps} />);

            const translateButton = screen.getByText('buttons.translate');
            expect(translateButton).toBeDisabled();
        });
    });

    describe('Directory selection', () => {
        it('should handle directory selection', async () => {
            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} />);

            const selectButton = screen.getByText('buttons.selectProfileDirectory');
            await user.click(selectButton);

            expect(FileService.openDirectoryDialog).toHaveBeenCalledWith('buttons.selectProfileDirectory');
            
            await waitFor(() => {
                expect(screen.getByText(/\/test\/directory/)).toBeInTheDocument();
            });
        });

        it('should enable scan button after directory selection', async () => {
            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} />);

            const selectButton = screen.getByText('buttons.selectProfileDirectory');
            await user.click(selectButton);

            await waitFor(() => {
                const scanButton = screen.getByText('buttons.scanMods');
                expect(scanButton).not.toBeDisabled();
            });
        });

        it('should handle directory selection error', async () => {
            (FileService.openDirectoryDialog as Mock).mockRejectedValueOnce(new Error('Permission denied'));
            
            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} />);

            const selectButton = screen.getByText('buttons.selectProfileDirectory');
            await user.click(selectButton);

            await waitFor(() => {
                expect(mockSetError).toHaveBeenCalledWith('errors.directorySelectionFailed: Permission denied');
            });
        });
    });

    describe('Scanning functionality', () => {
        it('scans as soon as a folder is chosen and can scan again', async () => {
            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} />);

            await user.click(screen.getByText('buttons.selectProfileDirectory'));
            await waitFor(() => expect(mockOnScan).toHaveBeenCalledWith('/test/directory', undefined));

            await user.click(await screen.findByText('buttons.scanMods'));
            await waitFor(() => expect(mockOnScan).toHaveBeenCalledTimes(2));
        });

        it('should show scanning state', async () => {
            let finish = () => {};
            mockOnScan.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));

            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} />);
            await user.click(screen.getByText('buttons.selectProfileDirectory'));

            expect(await screen.findByText('buttons.scanning')).toBeInTheDocument();
            finish();
            expect(await screen.findByText('buttons.scanMods')).toBeEnabled();
        });

        it('should display found targets', () => {
            const targets = [
                {
                    type: 'mod',
                    id: 'minecraft',
                    name: 'Minecraft',
                    version: '1.20.1',
                    path: '/mods/minecraft.jar',
                    relativePath: 'minecraft.jar',
                    selected: true
                },
                {
                    type: 'mod',
                    id: 'jei',
                    name: 'Just Enough Items',
                    version: '11.6.0',
                    path: '/mods/jei.jar',
                    relativePath: 'jei.jar',
                    selected: true
                }
            ];

            render(<TranslationTab {...defaultProps} translationTargets={targets} />);

            expect(screen.getByText('Minecraft')).toBeInTheDocument();
            expect(screen.getByText('Just Enough Items')).toBeInTheDocument();
        });
    });

    describe('Target selection', () => {
        it('should handle individual target selection', async () => {
            const user = userEvent.setup();
            const targets = [
                {
                    type: 'mod',
                    id: 'minecraft',
                    name: 'Minecraft',
                    version: '1.20.1',
                    path: '/mods/minecraft.jar',
                    relativePath: 'minecraft.jar',
                    selected: true
                }
            ];

            render(<TranslationTab {...defaultProps} translationTargets={targets} />);

            const checkbox = screen.getAllByRole('checkbox')[1]; // First is select all
            await user.click(checkbox);

            expect(mockUpdateTranslationTarget).toHaveBeenCalledWith(expect.objectContaining({ id: 'minecraft', path: expect.any(String) }), false);
        });

        it('toggles a target by clicking anywhere on its row, once', async () => {
            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} translationTargets={[{ id: 'jei', name: 'Just Enough Items', type: 'mod', path: '/mods/jei.jar', selected: false }]} />);

            await user.click(screen.getByText('Just Enough Items'));
            expect(mockUpdateTranslationTarget).toHaveBeenCalledTimes(1);
            expect(mockUpdateTranslationTarget).toHaveBeenCalledWith(expect.objectContaining({ id: 'jei' }), true);
        });

        it('should handle select all functionality', async () => {
            const user = userEvent.setup();
            const targets = [
                {
                    type: 'mod',
                    id: 'minecraft',
                    name: 'Minecraft',
                    version: '1.20.1',
                    path: '/mods/minecraft.jar',
                    relativePath: 'minecraft.jar',
                    selected: false
                },
                {
                    type: 'mod',
                    id: 'jei',
                    name: 'Just Enough Items',
                    version: '11.6.0',
                    path: '/mods/jei.jar',
                    relativePath: 'jei.jar',
                    selected: false
                }
            ];

            render(<TranslationTab {...defaultProps} translationTargets={targets} />);

            const selectAllCheckbox = screen.getAllByRole('checkbox')[0];
            await user.click(selectAllCheckbox);

            expect(mockSetTranslationTargets).toHaveBeenCalledWith(
                expect.arrayContaining([
                    expect.objectContaining({ id: 'minecraft', selected: true }),
                    expect.objectContaining({ id: 'jei', selected: true })
                ])
            );
        });
    });

    describe('Translation process', () => {
        beforeEach(() => {
            (FileService.openDirectoryDialog as Mock).mockResolvedValue('/test/directory');
            vi.mocked(TranslationService).mockImplementation(function () { return {
                createJob: vi.fn(),
                startJob: vi.fn(),
                translateChunk: vi.fn(),
                isJobInterrupted: vi.fn(),
                interruptJob: vi.fn(),
                cancel: vi.fn(),
                getJob: vi.fn(),
                getCombinedTranslatedContent: vi.fn(),
                clearJob: vi.fn(),
                clearAllJobs: vi.fn(),
                getAllJobs: vi.fn(),
                getApiCallCount: vi.fn()
            } as any; });
        });

        it('should validate before starting translation', async () => {
            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} />);

            const translateButton = screen.getByText('buttons.translate');
            await user.click(translateButton);

            expect(translateButton).toBeDisabled();
            expect(mockOnTranslate).not.toHaveBeenCalled();
        });

        it('should validate target language selection', async () => {
            const user = userEvent.setup();
            const targets = [
                {
                    type: 'mod',
                    id: 'minecraft',
                    name: 'Minecraft',
                    version: '1.20.1',
                    path: '/mods/minecraft.jar',
                    relativePath: 'minecraft.jar',
                    selected: true
                }
            ];

            render(<TranslationTab {...defaultProps} translationTargets={targets} />);

            const translateButton = screen.getByText('buttons.translate');
            await user.click(translateButton);

            expect(mockSetError).toHaveBeenCalledWith('errors.noTargetLanguageSelected');
        });

        it('should start translation with valid inputs', async () => {
            useAppStore.setState({ profileDirectory: '/test/directory' });
            const user = userEvent.setup();
            const targets = [
                {
                    type: 'mod',
                    id: 'minecraft',
                    name: 'Minecraft',
                    version: '1.20.1',
                    path: '/mods/minecraft.jar',
                    relativePath: 'minecraft.jar',
                    selected: true
                }
            ];

            // Mock invoke for log directory creation
            const { invoke } = await import('@tauri-apps/api/core');
            (invoke as Mock)
                .mockResolvedValueOnce(undefined) // clear_logs
                .mockResolvedValueOnce('session-123') // generate_session_id
                .mockResolvedValueOnce('/logs/session-123') // create_logs_directory_with_session
                .mockResolvedValueOnce('/temp/session-123'); // create_temp_directory_with_session

            render(<TranslationTab {...defaultProps} translationTargets={targets} />);

            // Select target language
            const languageSelector = screen.getByRole('combobox');
            await user.click(languageSelector);
            await user.click(screen.getByRole('option', { name: 'Japanese (ja_jp)' }));

            // Click translate
            const translateButton = screen.getByText('buttons.translate');
            await user.click(translateButton);

            expect(mockOnTranslate).not.toHaveBeenCalled();
            await user.click(await screen.findByRole('button', { name: 'translationStart.start' }));

            await waitFor(() => {
                expect(mockSetTranslating).toHaveBeenCalledWith(true);
                expect(mockOnTranslate).toHaveBeenCalled();
            });

            // Verify TranslationService was created
            expect(TranslationService).toHaveBeenCalledWith(
                expect.objectContaining({
                    llmConfig: expect.objectContaining({
                        provider: 'openai',
                        apiKey: 'test-key'
                    }),
                    chunkSize: 50,
                    useTokenBasedChunking: false
                })
            );
        });

        it('should show progress during translation', () => {
            render(<TranslationTab {...defaultProps} isTranslating={true} progress={50} wholeProgress={25} />);

            expect(screen.getByText('buttons.translating')).toBeInTheDocument();
            expect(screen.getByText('progress.translatingMods 50%')).toBeInTheDocument();
            expect(screen.getByText('progress.wholeProgress 25%')).toBeInTheDocument();
            expect(screen.getByText('buttons.cancel')).toBeInTheDocument();
        });

        it('should handle translation cancellation', async () => {
            const mockTranslationService = {
                cancel: vi.fn()
            };
            mockSetTranslationServiceRef.mockImplementation((service) => {
                Object.assign(mockTranslationService, service);
            });

            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} isTranslating={true} currentJobId="job-123" />);

            const cancelButton = screen.getByText('buttons.cancel');
            await user.click(cancelButton);

            expect(mockSetError).toHaveBeenCalledWith('info.translationCancelled');
            expect(mockSetTranslating).toHaveBeenCalledWith(false);
            expect(mockSetProgress).toHaveBeenCalledWith(0);
            expect(mockSetWholeProgress).toHaveBeenCalledWith(0);
        });
    });

    describe('Filtering functionality', () => {
        it('should filter targets by name', async () => {
            const user = userEvent.setup();
            const targets = [
                {
                    type: 'mod',
                    id: 'minecraft',
                    name: 'Minecraft',
                    version: '1.20.1',
                    path: '/mods/minecraft.jar',
                    relativePath: 'minecraft.jar',
                    selected: true
                },
                {
                    type: 'mod',
                    id: 'jei',
                    name: 'Just Enough Items',
                    version: '11.6.0',
                    path: '/mods/jei.jar',
                    relativePath: 'jei.jar',
                    selected: true
                }
            ];

            render(<TranslationTab {...defaultProps} translationTargets={targets} />);

            const filterInput = screen.getByPlaceholderText('filters.filterMods');
            await user.type(filterInput, 'mine');

            expect(screen.getByText('Minecraft')).toBeInTheDocument();
            expect(screen.queryByText('Just Enough Items')).not.toBeInTheDocument();
        });

        it('should filter targets by id', async () => {
            const user = userEvent.setup();
            const targets = [
                {
                    type: 'mod',
                    id: 'minecraft',
                    name: 'Minecraft',
                    version: '1.20.1',
                    path: '/mods/minecraft.jar',
                    relativePath: 'minecraft.jar',
                    selected: true
                },
                {
                    type: 'mod',
                    id: 'jei',
                    name: 'Just Enough Items',
                    version: '11.6.0',
                    path: '/mods/jei.jar',
                    relativePath: 'jei.jar',
                    selected: true
                }
            ];

            render(<TranslationTab {...defaultProps} translationTargets={targets} />);

            const filterInput = screen.getByPlaceholderText('filters.filterMods');
            await user.type(filterInput, 'jei');

            expect(screen.queryByText('Minecraft')).not.toBeInTheDocument();
            expect(screen.getByText('Just Enough Items')).toBeInTheDocument();
        });
    });

    describe('Sorting functionality', () => {
        it('should sort targets by column', async () => {
            const user = userEvent.setup();
            const targets = [
                {
                    type: 'mod',
                    id: 'b-mod',
                    name: 'B Mod',
                    version: '2.0.0',
                    path: '/mods/b.jar',
                    relativePath: 'b.jar',
                    selected: true
                },
                {
                    type: 'mod',
                    id: 'a-mod',
                    name: 'A Mod',
                    version: '1.0.0',
                    path: '/mods/a.jar',
                    relativePath: 'a.jar',
                    selected: true
                }
            ];

            render(<TranslationTab {...defaultProps} translationTargets={targets} />);

            // Click on name column to sort
            const nameHeader = screen.getByText('tables.modName');
            await user.click(nameHeader);

            // Should be sorted A-Z by default
            const rows = screen.getAllByRole('row');
            expect(rows[1]).toHaveTextContent('B Mod');
            expect(rows[2]).toHaveTextContent('A Mod');

            // Click again to reverse
            await user.click(nameHeader);

            const reversedRows = screen.getAllByRole('row');
            expect(reversedRows[1]).toHaveTextContent('A Mod');
            expect(reversedRows[2]).toHaveTextContent('B Mod');
        });
    });

    describe('Error display', () => {
        it('should display errors', () => {
            render(<TranslationTab {...defaultProps} error="Test error message" />);

            expect(screen.getByText('Test error message')).toBeInTheDocument();
        });

        it('should clear errors on new operations', async () => {
            const user = userEvent.setup();
            render(<TranslationTab {...defaultProps} error="Test error message" />);

            expect(screen.getByText('Test error message')).toBeInTheDocument();

            // Select directory should clear error
            await user.click(screen.getByText('buttons.selectProfileDirectory'));

            expect(mockSetError).toHaveBeenCalledWith(null);
        });
    });
    it('restores a pending batch selection while keeping the current credentials', async () => {
        vi.stubGlobal('indexedDB', {});
        const savedConfig = {...defaultProps.config, llm:{...defaultProps.config.llm, apiKey:'', apiKeys:{}}};
        vi.mocked(recoveryRead).mockResolvedValue({id:'saved-session',targets:[{id:'q',name:'Quest',path:'/old/quest.snbt',selected:true,type:'ftb'}],language:'ja_jp',directory:'/original/minecraft',config:savedConfig});
        render(<TranslationTab {...defaultProps} />);
        await screen.findByText('batchRecovery.resume');
        fireEvent.click(screen.getByText('batchRecovery.resume'));
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(useAppStore.getState().profileDirectory).toBe('/original/minecraft');
        expect(useAppStore.getState().config.llm.apiKey).toBe(defaultProps.config.llm.apiKey);
        expect(screen.getAllByRole('radio')[0]).toBeChecked();
        expect(screen.getAllByRole('radio')[1]).toBeDisabled();
        expect(mockOnTranslate).not.toHaveBeenCalled();
        expect(recoveryWrite).not.toHaveBeenCalled();
        vi.unstubAllGlobals();
    });

});
