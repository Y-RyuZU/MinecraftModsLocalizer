"use client";

import { invoke } from "@tauri-apps/api/core";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { VerticalStepper } from "@/components/ui/stepper";
import { useAppTranslation } from "@/lib/i18n";
import { useState } from "react";

const preferenceKey = "mml.translation-connection";
export type AgentProvider = "agy" | "claude";
export type TranslationConnection = "chatgpt" | AgentProvider | "api";
export const usageUrl = "https://chatgpt.com/#settings/Usage";

export function desktopAvailable() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function getTranslationConnection(hasApiKey: boolean): TranslationConnection {
  const choice = window.localStorage.getItem(preferenceKey);
  if (choice === "chatgpt" || choice === "agy" || choice === "claude" || choice === "api") return choice;
  return hasApiKey ? "api" : "chatgpt";
}

/** Like getTranslationConnection, but people who rely on an environment variable keep using it. */
export async function resolveTranslationConnection(hasApiKey: boolean, provider: string): Promise<TranslationConnection> {
  const connection = getTranslationConnection(hasApiKey);
  if (connection !== "chatgpt" || window.localStorage.getItem(preferenceKey)) return connection;
  const environmentKey = await invoke<string | null>("get_api_key_from_environment", { provider }).catch(() => null);
  return environmentKey ? "api" : connection;
}

export function selectConnection(connection: TranslationConnection) {
  window.localStorage.setItem(preferenceKey, connection);
  window.dispatchEvent(new Event(preferenceKey));
}

export function listenForConnectionChange(refresh: () => void) {
  window.addEventListener(preferenceKey, refresh);
  return () => window.removeEventListener(preferenceKey, refresh);
}

export function openChatGPTUsage() {
  return invoke("open_external_url", { url: usageUrl });
}

export function ChatGPTConnectionDialog({ open, onOpenChange, onStart }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStart?: () => void;
}) {
  const { t } = useAppTranslation();
  const [status, setStatus] = useState<"ready" | "waiting" | "connected" | "failed">("ready");
  const [failure, setFailure] = useState("plan.connectionFailed");

  const close = (value: boolean) => {
    if (status === "waiting") return;
    if (!value) setStatus("ready");
    onOpenChange(value);
  };

  const connect = async () => {
    setStatus("waiting");
    try {
      await invoke("chatgpt_connect");
      selectConnection("chatgpt");
      setStatus("connected");
    } catch (error) {
      if (error === "chatgpt_cancelled") {
        setStatus("ready");
        onOpenChange(false);
      } else {
        setFailure(({
          chatgpt_models: "plan.lunaUnavailable", chatgpt_timeout: "plan.callbackFailed", chatgpt_callback: "plan.callbackFailed",
          chatgpt_unavailable: "plan.unavailable", chatgpt_not_eligible: "plan.notEligible", chatgpt_account_changed: "plan.accountChanged",
        } as Record<string, string>)[String(error)] ?? "plan.connectionFailed");
        setStatus("failed");
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("plan.title")}</DialogTitle>
          <DialogDescription>{t("plan.description")}</DialogDescription>
        </DialogHeader>
        <VerticalStepper steps={[
          {
            title: t("plan.allowStep"),
            state: status === "connected" ? "done" : status === "waiting" ? "busy" : status === "failed" ? "error" : "current",
            content: status === "waiting" ? <p role="status">{t("plan.waiting")}</p>
              : status === "failed" ? <p role="alert" className="text-destructive">{t(failure)}</p> : undefined,
          },
          { title: t(status === "connected" ? "plan.connected" : "plan.readyStep"), state: status === "connected" ? "done" : "upcoming" },
        ]} />
        <DialogFooter>
          {status === "waiting" ? (
            <Button variant="outline" onClick={() => { void invoke("chatgpt_cancel").catch(() => {}); }}>
              {t("plan.cancel")}
            </Button>
          ) : status === "connected" ? (
            <Button onClick={() => { close(false); onStart?.(); }}>
              {t(onStart ? "plan.review" : "plan.done")}
            </Button>
          ) : (
            <Button onClick={() => { void connect(); }}>{t("plan.continue")}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
