import { afterEach, expect, it, vi } from 'vitest';
import { AnthropicAdapter } from '@/lib/adapters/anthropic-adapter';
import { GeminiAdapter } from '@/lib/adapters/gemini-adapter';
import { DEFAULT_MODELS } from '@/lib/constants/defaults';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn().mockResolvedValue(undefined) }));
afterEach(() => vi.unstubAllGlobals());

const request = { content: { 'test.key': 'Test Value' }, targetLanguage: 'ja_jp' };
const translated = { 'test.key': 'テスト値' };
const text = JSON.stringify(translated);
const config = { apiKey: 'synthetic-key', maxRetries: 0, temperature: 0.3 };

it('sends the Anthropic default with low effort and without sampling parameters', async () => {
  const fetch = vi.fn(async (_url: unknown, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      model: DEFAULT_MODELS.anthropic,
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
    });
    expect(body).not.toHaveProperty('temperature');
    return Response.json({
      model: DEFAULT_MODELS.anthropic,
      content: [{ type: 'text', text }],
      usage: { input_tokens: 20, output_tokens: 10 },
    });
  });
  vi.stubGlobal('fetch', fetch);

  const adapter = new AnthropicAdapter({ ...config, provider: 'anthropic' });
  expect((await adapter.translate(request)).content).toEqual(translated);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('sends the Google default and low thinking level in GenerateContent', async () => {
  const fetch = vi.fn(async (url: unknown, init: RequestInit) => {
    expect(String(url)).toContain(`/${DEFAULT_MODELS.google}:generateContent`);
    const { generationConfig } = JSON.parse(String(init.body));
    expect(generationConfig).toMatchObject({ thinkingConfig: { thinkingLevel: 'LOW' } });
    expect(generationConfig).not.toHaveProperty('temperature');
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  });
  vi.stubGlobal('fetch', fetch);

  const adapter = new GeminiAdapter({ ...config, provider: 'google' });
  expect((await adapter.translate(request)).content).toEqual(translated);
  expect(fetch).toHaveBeenCalledTimes(1);
});
