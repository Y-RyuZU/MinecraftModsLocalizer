"use client";

import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, ExternalLink, Eye, EyeOff, KeyRound } from "lucide-react";
import {
  AppConfig,
  DEFAULT_MODELS,
  DEFAULT_API_CONFIG,
  normalizeProvider,
  PROVIDER_DEFINITIONS,
  ProviderId
} from "@/lib/types/config";
import { useAppTranslation } from "@/lib/i18n";
import { API_MODEL_CHOICES, usesModelSamplingDefaults } from "@/lib/constants/defaults";

interface LLMSettingsProps {
  config: AppConfig;
  setConfig: (config: AppConfig) => void;
}

const providerOptions: ProviderId[] = ["openai", "anthropic", "gemini"];

export function LLMSettings({ config, setConfig }: LLMSettingsProps) {
  const { t } = useAppTranslation();
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyMessage, setApiKeyMessage] = useState<string | null>(null);
  const provider = normalizeProvider(config.llm.provider);
  const providerDefinition = PROVIDER_DEFINITIONS[provider];
  const providerApiKey = config.llm.apiKeys?.[provider] || (config.llm.provider === provider ? config.llm.apiKey : "");
  const defaultModel = DEFAULT_MODELS[provider];
  const models: readonly string[] = API_MODEL_CHOICES[provider];
  const model = config.llm.model ?? defaultModel;
  const [editingCustomModel, setEditingCustomModel] = useState(false);
  const isCustomModel = editingCustomModel || (model === defaultModel
    ? config.llm.modelOverride === true
    : !models.includes(model));
  const modelChoice = isCustomModel ? "__custom__" : model === defaultModel ? "__default__" : model;

  const updateLLM = (patch: Partial<AppConfig["llm"]>) => {
    setConfig({
      ...config,
      llm: {
        ...config.llm,
        ...patch
      }
    });
  };

  const handleProviderChange = (value: string) => {
    const nextProvider = normalizeProvider(value);
    const nextApiKey = config.llm.apiKeys?.[nextProvider] || "";
    updateLLM({
      provider: nextProvider,
      apiKey: nextApiKey,
      model: DEFAULT_MODELS[nextProvider],
      modelOverride: false
    });
    setEditingCustomModel(false);
    setApiKeyMessage(null);
  };

  const handleOpenProviderConsole = async () => {
    try {
      await invoke("open_external_url", { url: providerDefinition.apiKeyUrl });
    } catch {
      window.open(providerDefinition.apiKeyUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleLoadEnvironmentKey = async () => {
    try {
      const key = await invoke<string | null>("get_api_key_from_environment", { provider });
      if (!key) {
        setApiKeyMessage(`${providerDefinition.environmentVariable}: ${t("settings.apiKeyNotFound") || "not found"}`);
        return;
      }

      updateLLM({
        apiKey: key,
        apiKeys: { ...config.llm.apiKeys, [provider]: key }
      });
      setApiKeyMessage(t("settings.apiKeyLoaded") || "API key loaded from environment");
    } catch (error) {
      console.error("Failed to load API key from environment:", error);
      setApiKeyMessage(t("settings.apiKeyNotFound") || "Could not load API key from environment");
    }
  };

  return (
        <div className="grid gap-5 p-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("settings.provider")}</label>
            <Select value={provider} onValueChange={handleProviderChange}>
              <SelectTrigger>
                <SelectValue placeholder={t("settings.selectProvider")} />
              </SelectTrigger>
              <SelectContent>
                {providerOptions.map((id) => (
                  <SelectItem key={id} value={id}>
                    {PROVIDER_DEFINITIONS[id].name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">{t("settings.apiKey")}</label>
            <div className="relative flex items-center">
              <Input
                type={showApiKey ? "text" : "password"}
                value={providerApiKey}
                onChange={(event) => {
                  const key = event.target.value;
                  updateLLM({
                    apiKey: key,
                    apiKeys: { ...config.llm.apiKeys, [provider]: key }
                  });
                  setApiKeyMessage(null);
                }}
                placeholder={t("settings.apiKeyPlaceholder")}
                className="pr-10"
              />
              <button
                type="button"
                aria-label={t(showApiKey ? 'settings.hideApiKey' : 'settings.showApiKey')}
                className="absolute right-2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowApiKey(!showApiKey)}
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleOpenProviderConsole}>
                <KeyRound className="mr-2 h-4 w-4" />
                {t("settings.getApiKey") || "Get API key"}
                <ExternalLink className="ml-2 h-3 w-3" />
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleLoadEnvironmentKey}>
                <Download className="mr-2 h-4 w-4" />
                {t("settings.loadApiKeyFromEnvironment") || "Load from environment"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("settings.environmentVariable") || "Environment variable"}: {providerDefinition.environmentVariable}
              {providerDefinition.alternativeEnvironmentVariable && ` (${providerDefinition.alternativeEnvironmentVariable})`}
            </p>
            {apiKeyMessage && <p className="text-xs text-muted-foreground">{apiKeyMessage}</p>}
          </div>

          <div className="space-y-2">
            <label htmlFor="api-model-choice" className="text-sm font-medium">{t("settings.model")}</label>
            <Select value={modelChoice} onValueChange={(value) => {
              setEditingCustomModel(value === "__custom__");
              if (value === "__default__") updateLLM({ model: defaultModel, modelOverride: false });
              else updateLLM({ model: value === "__custom__" ? model : value, modelOverride: true });
            }}>
              <SelectTrigger id="api-model-choice">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__default__">{t("settings.recommendedModel", { model: defaultModel })}</SelectItem>
                {models.map((id) => <SelectItem key={id} value={id}>{id}</SelectItem>)}
                <SelectItem value="__custom__">{t("settings.customModel")}</SelectItem>
              </SelectContent>
            </Select>
            {isCustomModel && (
              <Input
                aria-label={t("settings.customModel")}
                value={model}
                onChange={(event) => updateLLM({ model: event.target.value, modelOverride: true })}
                onBlur={(event) => {
                  const typed = event.target.value.trim();
                  updateLLM(typed ? { model: typed, modelOverride: true } : { model: defaultModel, modelOverride: false });
                  if (!typed) setEditingCustomModel(false);
                }}
                placeholder={t("settings.modelPlaceholder")}
              />
            )}
          </div>

          <div className="col-span-2 flex items-start gap-2">
            <input
              id={`${provider}-batch-api`}
              type="checkbox"
              className="mt-1 h-4 w-4 accent-primary"
              checked={config.llm.batchApiByProvider?.[provider] ?? false}
              onChange={(event) => updateLLM({
                batchApiByProvider: {
                  ...config.llm.batchApiByProvider,
                  [provider]: event.target.checked
                }
              })}
            />
            <div className="space-y-1">
              <label htmlFor={`${provider}-batch-api`} className="text-sm font-medium">
                {t("settings.providerBatchApi") || "Use provider Batch API"}
              </label>
              <p className="text-xs text-muted-foreground">
                {t("settings.providerBatchApiHint") || "Off by default. Asynchronous bulk translation is used only when a job has multiple chunks; it may take up to 24 hours. Keep the app open until results are saved."}
              </p>
            </div>
          </div>

          {!usesModelSamplingDefaults(provider, model) && <div className="space-y-2">
            <label className="text-sm font-medium">{t("settings.temperature") || "Temperature"}</label>
            <Input
              type="number"
              value={config.llm.temperature ?? DEFAULT_API_CONFIG.temperature}
              onChange={(event) => updateLLM({ temperature: Number.parseFloat(event.target.value) || 0 })}
              placeholder={DEFAULT_API_CONFIG.temperature.toString()}
              min="0"
              max="2"
              step="0.1"
            />
            <p className="text-xs text-muted-foreground">
              {t("settings.temperatureHint") || "Controls randomness (0.0-2.0)."}
            </p>
          </div>}

        </div>
  );
}
