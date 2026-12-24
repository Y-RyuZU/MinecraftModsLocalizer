import { invoke } from "@tauri-apps/api/core";
import { BaseLLMAdapter } from "./base-llm-adapter";
import { TranslationRequest, TranslationResponse } from "../types/llm";

const names: Record<string, string> = { chatgpt: "OpenAI (ChatGPT)", agy: "Google (Gemini)", claude: "Anthropic (Claude)" };

export class SubscriptionAdapter extends BaseLLMAdapter {
  public id = this.config.provider;
  public name = names[this.id];
  public requiresApiKey = false;

  public async validateApiKey(): Promise<boolean> {
    return false;
  }

  public async translate(request: TranslationRequest): Promise<TranslationResponse> {
    const input = JSON.stringify(request.content);
    const instructions = this.getSystemPrompt(request.targetLanguage, request.systemPromptSupplement);
    const formatted = this.formatUserPrompt(request.content, request.targetLanguage);
    // A custom prompt may omit {content}; the source must still reach the model.
    const prompt = formatted.includes(input) ? formatted : `${formatted}\n\n${input}`;
    let raw: string;
    try {
      raw = this.id === "chatgpt"
        ? await invoke<string>("chatgpt_translate", { instructions, prompt })
        : await invoke<string>("agent_translate", { instructions, prompt, provider: this.id, keys: Object.keys(request.content) });
    } catch (error) {
      // Tauri rejects with the plain error code returned by Rust.
      throw error instanceof Error ? error : new Error(String(error));
    }
    return { content: this.parseResponse(stripJsonFence(raw), request.content) };
  }
}

function stripJsonFence(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*\n([\s\S]+)\n```$/i, "$1");
}
