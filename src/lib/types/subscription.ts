/** Connections that translate with the user's own AI plan instead of an API key. */
export const SUBSCRIPTION_PROVIDERS = ["chatgpt", "agy", "claude"] as const;
export type SubscriptionProvider = typeof SUBSCRIPTION_PROVIDERS[number];

export function isSubscriptionProvider(provider: string): provider is SubscriptionProvider {
  return (SUBSCRIPTION_PROVIDERS as readonly string[]).includes(provider);
}

/** Why a job on the user's plan failed, for the message shown when it ends. */
export function subscriptionErrorCode(
  service: { usesSubscription: boolean },
  job: { chunks: { error?: string }[] } | null | undefined
): { errorCode?: string } {
  const errors = service.usesSubscription ? job?.chunks.flatMap(chunk => chunk.error ?? []) ?? [] : [];
  return errors.length ? { errorCode: errors.find(isSubscriptionStop) ?? errors[0] } : {};
}

/** Failures where sending more requests cannot help until the user acts. */
export function isSubscriptionStop(code: string): boolean {
  return /^(chatgpt_(usage_limit|reconnect|permission|not_eligible|cancelled|models|storage)|agent_\w+|agy_\w+)$/.test(code);
}
