import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { TargetTable } from '@/components/tabs/common/target-table';
import type { TranslationTarget } from '@/lib/types/minecraft';

vi.mock('@/lib/i18n', () => ({ useAppTranslation: () => ({ t: (key: string) => key }) }));

it('selects only the rows that match the search', async () => {
  const target = (name: string): TranslationTarget => ({ type: 'mod', id: name, name, path: name, selected: false });
  const targets = [target('create'), target('jei')];
  const onToggleAll = vi.fn();
  render(<TargetTable targets={targets} columns={[{ key: 'name', label: 'name' }]} filterText="cre" targetLanguage="ja_jp"
    disabled={false} onToggle={vi.fn()} onToggleAll={onToggleAll} onUpdate={vi.fn()} />);
  await userEvent.click(screen.getAllByRole('checkbox')[0]);
  expect(onToggleAll).toHaveBeenCalledWith([targets[0]], true);
});
