import { beforeEach, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { validateTranslation } from '@/lib/utils/translation-validation';
import { TranslationService } from '@/lib/services/translation-service';
import { runTranslationJobs } from '@/lib/services/translation-runner';
import { TranslationResult } from '@/lib/types/minecraft';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const source = { a: 'Heat: %s', b: '§aReady' };
const translated = { a: '熱: %s', b: '§a準備完了' };
let plan: (() => Promise<string>);
let planCalls: string[];
let planRequests: { instructions: string; prompt: string }[];

beforeEach(() => {
  planCalls = [];
  planRequests = [];
  vi.mocked(invoke).mockImplementation(async (command: string, args?: unknown) => {
    if (command === 'chatgpt_translate' || command === 'agent_translate') {
      planCalls.push(command);
      planRequests.push(args as typeof planRequests[number]);
      return plan();
    }
    return undefined;
  });
});

function service(provider: string, chunkSize = 50, maxRetries = 1) {
  return new TranslationService({
    llmConfig: { provider, apiKey: '', maxRetries, useBatchApi: true },
    chunkSize, maxRetries,
  });
}

async function run(target: TranslationService, contents: Record<string, string>[]) {
  const results: TranslationResult[] = [];
  const writeOutput = vi.fn().mockResolvedValue(undefined);
  await runTranslationJobs({
    jobs: contents.map((content, index) => target.createJob(content, 'ja_jp', `mod-${index}`)),
    translationService: target,
    getOutputPath: () => 'pack', getResultContent: job => target.getCombinedTranslatedContent(job.id),
    writeOutput, onResult: result => results.push(result), targetLanguage: 'ja_jp', type: 'mod',
  });
  return { results, writeOutput };
}

it('translates with the ChatGPT plan without an API key or Batch', async () => {
  plan = async () => '```json\n' + JSON.stringify(translated) + '\n```';
  const target = service('chatgpt');
  expect(target.usesBatchApi).toBe(false);
  const { results, writeOutput } = await run(target, [source]);
  expect(results[0]).toMatchObject({ success: true, content: translated });
  expect(results[0]).not.toHaveProperty('errorCode');
  expect(writeOutput).toHaveBeenCalledTimes(1);
});

it('stops the whole run at the usage limit and writes nothing', async () => {
  plan = () => Promise.reject('chatgpt_usage_limit');
  const { results, writeOutput } = await run(service('chatgpt', 1, 3), [source, source]);
  expect(planCalls).toHaveLength(1);
  expect(results.map(result => result.errorCode)).toEqual(['chatgpt_usage_limit', 'chatgpt_usage_limit']);
  expect(writeOutput).not.toHaveBeenCalled();
});

it('retries a temporary outage', async () => {
  let attempts = 0;
  plan = () => ++attempts === 1 ? Promise.reject('chatgpt_unavailable') : Promise.resolve(JSON.stringify(translated));
  const { results } = await run(service('chatgpt'), [source]);
  expect(planCalls).toHaveLength(2);
  expect(results[0].success).toBe(true);
});

it.each(['chatgpt', 'agy', 'claude'])('tells %s what was wrong and asks only for that entry', async provider => {
  let attempts = 0;
  plan = async () => JSON.stringify(++attempts === 1 ? { ...translated, a: '熱' } : { a: translated.a });
  const { results } = await run(service(provider), [source]);
  expect(planCalls).toHaveLength(2);
  expect(planRequests[1].instructions).toContain('"a": must contain exactly these codes: %s; it had: (none). Source: "Heat: %s". Your answer: "熱"');
  expect(planRequests[1].prompt).toContain('{"a":"Heat: %s"}');
  expect(results[0].content).toEqual(translated);
});

it('gives up without writing anything when the answer stays wrong', async () => {
  plan = async () => JSON.stringify({ a: '熱' });
  const { results, writeOutput } = await run(service('claude'), [source]);
  expect(planCalls).toHaveLength(2);
  expect(results[0].success).toBe(false);
  expect(writeOutput).not.toHaveBeenCalled();
});

it.each<[string, Record<string, string>, unknown, RegExp | null]>([
  ['numbered placeholders may move', { a: '%1$s of %2$s' }, { a: '%2$s の %1$s' }, null],
  ['unnumbered placeholders may not', { a: '%s: %d' }, { a: '%d: %s' }, /in this order: %s %d/],
  ['escaped percent signs count', { a: '50%% §c%s' }, { a: '50% §c%s' }, /exactly these codes: %% §c %s; it had: §c %s/],
  ['a plain percent sign is text', { a: '5%damage' }, { a: '5%ダメージ' }, null],
  ['missing entries are named', source, { a: translated.a }, /missing: b/],
  ['added entries are named', source, { ...translated, c: 'x' }, /"c": not in the input/],
  ['empty values are refused', source, { ...translated, b: ' ' }, /"b": is empty/],
  ['values must be text', source, { ...translated, b: ['x'] }, /"b": must be a string, but was an array/],
  ['lists are refused', source, [translated], /must be a JSON object/],
])('%s', (_name, input, answer, problem) => {
  const check = () => validateTranslation(input, answer);
  if (problem) expect(check).toThrow(problem); else expect(check).not.toThrow();
});
