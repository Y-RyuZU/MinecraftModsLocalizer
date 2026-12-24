import { expect, mock, test } from "bun:test";

const answers: Array<(keys: string[]) => string> = [];
let requests = 0;
mock.module("@tauri-apps/api/core", () => ({
  invoke: async (command: string, args: { prompt?: string; keys?: string[] }) => {
    if (command !== "agent_translate") return undefined;
    requests++;
    return (answers.shift() ?? (keys => JSON.stringify(Object.fromEntries(keys.map(key => [key, "訳"])))))(args.keys ?? []);
  }
}));
const { TranslationService } = await import("../translation-service");
const { runTranslationJobs } = await import("../translation-runner");
const { subscriptionErrorCode } = await import("../../types/subscription");
const { useAppStore } = await import("../../store");

const service = (provider: "agy" | "claude", chunkSize = 1) =>
  new TranslationService({ llmConfig: { provider, apiKey: "" }, chunkSize, maxRetries: 0 });
const entries = (count: number, text = "Text") =>
  Object.fromEntries(Array.from({ length: count }, (_, index) => [`key.${index}`, text]));

test("cancelling also stops jobs that have not started", async () => {
  requests = 0;
  const translation = service("claude");
  const jobs = [translation.createJob(entries(1), "ja_jp"), translation.createJob(entries(1), "ja_jp")];
  await translation.startJob(jobs[0].id);
  translation.cancel();
  expect((await translation.startJob(jobs[1].id)).status).toBe("interrupted");
  expect(requests).toBe(1);
});

test("a file that already failed costs no further requests, and the reason is reported", async () => {
  requests = 0;
  answers.push(() => "no JSON");
  const translation = service("claude");
  const jobs = [translation.createJob(entries(3), "ja_jp"), translation.createJob(entries(1), "ja_jp")];
  const results: { success: boolean; errorCode?: string }[] = [];
  await runTranslationJobs({
    jobs, translationService: translation, targetLanguage: "ja_jp", type: "mod",
    getOutputPath: () => "out", getResultContent: job => translation.getCombinedTranslatedContent(job.id),
    writeOutput: async () => {}, onResult: result => results.push(result)
  });
  expect(requests).toBe(2);
  expect(results.map(result => result.success)).toEqual([false, true]);
  expect(results[0].errorCode).toBeTruthy();
});

test("the reason for a used-up allowance reaches the message, whatever failed first", () => {
  const job = { chunks: [{ error: "Invalid JSON" }, { error: "agent_usage_limit" }, {}] };
  expect(subscriptionErrorCode({ usesSubscription: true }, job)).toEqual({ errorCode: "agent_usage_limit" });
  expect(subscriptionErrorCode({ usesSubscription: false }, job)).toEqual({});
});

test("Antigravity gets a whole file, but no more than it can answer at once", () => {
  const translation = service("agy");
  expect(translation.createJob(entries(300), "ja_jp").chunks).toHaveLength(1);
  const many = translation.createJob(entries(1000), "ja_jp").chunks;
  expect(many.map(chunk => Object.keys(chunk.content).length)).toEqual([400, 400, 200]);
  const long = translation.createJob(entries(3, "x".repeat(30_000)), "ja_jp").chunks;
  expect(long).toHaveLength(3);
});

test("choosing another folder forgets the items of the previous one", () => {
  const store = useAppStore.getState();
  store.setProfileDirectory("C:/A");
  store.setQuestTranslationTargets([{ type: "ftb", id: "q", name: "q", path: "C:/A/q.snbt", selected: true }]);
  store.setProfileDirectory("C:/A");
  expect(useAppStore.getState().questTranslationTargets).toHaveLength(1);
  store.setProfileDirectory("C:/B");
  expect(useAppStore.getState().questTranslationTargets).toEqual([]);
});
