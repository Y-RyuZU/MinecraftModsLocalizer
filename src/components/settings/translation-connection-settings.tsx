import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { useAppTranslation } from "@/lib/i18n";
import { AgentConnectionDialog } from "./agent-connection";
import {
  ChatGPTConnectionDialog, desktopAvailable, listenForConnectionChange,
  openChatGPTUsage, selectConnection, resolveTranslationConnection, type AgentProvider, type TranslationConnection,
} from "./chatgpt-connection";

export function TranslationConnectionSettings({ hasApiKey, provider, children }: {
  hasApiKey: boolean;
  provider: string;
  children: React.ReactNode;
}) {
  const { t } = useAppTranslation();
  const [desktop, setDesktop] = useState(false);
  const [connection, setConnection] = useState<TranslationConnection>("api");
  /** Undefined while the official client is being asked. */
  const [ready, setReady] = useState<Partial<Record<TranslationConnection, boolean>>>({});
  const [agent, setAgent] = useState<AgentProvider | null>(null);
  const [dialog, setDialog] = useState(false);
  const [error, setError] = useState(false);
  const [revokeUnconfirmed, setRevokeUnconfirmed] = useState(false);

  useEffect(() => {
    setDesktop(desktopAvailable());
    if (!desktopAvailable()) return;
    let active = true;
    const refresh = () => {
      void resolveTranslationConnection(hasApiKey, provider).then(setConnection);
      const update = (id: TranslationConnection, value: boolean) => { if (active) setReady(current => ({ ...current, [id]: value })); };
      void invoke<boolean>("chatgpt_connected").then(value => update("chatgpt", value), () => { update("chatgpt", false); setError(true); });
      for (const id of ["agy", "claude"] as const) {
        void invoke<boolean>("agent_status", { provider: id }).then(value => update(id, value), () => update(id, false));
      }
    };
    refresh();
    const stop = listenForConnectionChange(refresh);
    return () => { active = false; stop(); };
  }, [hasApiKey, provider]);

  if (!desktop) return children;
  const use = (choice: TranslationConnection) => {
    if (choice === connection) return;
    if (choice === "api" || ready[choice]) selectConnection(choice);
    else if (choice === "chatgpt") setDialog(true);
    else setAgent(choice);
  };
  const rows: { id: TranslationConnection; name: string; description: string; recommended?: boolean }[] = [
    { id: "chatgpt", name: t("plan.label"), description: t("plan.chatgptSummary"), recommended: true },
    { id: "agy", name: t("plan.agyName"), description: t("plan.agySummary") },
    { id: "claude", name: t("plan.claudeTitle"), description: t("plan.claudeSummary") },
    { id: "api", name: t("settings.apiKey"), description: t("plan.apiSummary") },
  ];

  return (
    <>
      <RadioGroup aria-label={t("plan.settingsTitle")} value={connection} onValueChange={value => use(value as TranslationConnection)}>
        {rows.map(({ id, name, description, recommended }) => (
          <div key={id} className="space-y-2">
            <FieldLabel>
              <Field orientation="horizontal">
                <RadioGroupItem value={id} aria-label={name} />
                <FieldContent>
                  <FieldTitle>{name}{recommended && <Badge variant="outline">{t("plan.recommended")}</Badge>}</FieldTitle>
                  <FieldDescription>{description}</FieldDescription>
                </FieldContent>
                <ConnectionStatus active={connection === id} ready={id === "api" ? hasApiKey : ready[id]} isApi={id === "api"} />
              </Field>
            </FieldLabel>
            {id === "chatgpt" && ready.chatgpt && <div className="flex gap-2 pl-11">
              <Button variant="outline" size="sm" onClick={() => { void openChatGPTUsage().catch(() => setError(true)); }}>{t("plan.usage")}</Button>
              <Button variant="ghost" size="sm" onClick={async () => {
                try {
                  const revoked = await invoke<boolean>("chatgpt_disconnect");
                  setReady(current => ({ ...current, chatgpt: false }));
                  setRevokeUnconfirmed(!revoked);
                } catch { setError(true); }
              }}>{t("plan.disconnect")}</Button>
            </div>}
            {id === "chatgpt" && error && <p role="alert" className="pl-11 text-sm text-destructive">{t("plan.connectionFailed")}</p>}
            {id === "chatgpt" && revokeUnconfirmed && <p role="status" className="pl-11 text-sm">{t("plan.revokeUnconfirmed")}</p>}
            {id !== "api" && connection === id && ready[id] === false && (
              <Button className="ml-11" size="sm" onClick={() => id === "chatgpt" ? setDialog(true) : setAgent(id)}>{t("plan.connect")}</Button>
            )}
          </div>
        ))}
      </RadioGroup>
      {connection === "api" && <div className="mt-2 rounded-md border">{children}</div>}
      <ChatGPTConnectionDialog open={dialog} onOpenChange={setDialog} />
      {agent && <AgentConnectionDialog provider={agent} onClose={() => setAgent(null)} />}
    </>
  );
}

function ConnectionStatus({ active, ready, isApi }: { active: boolean; ready?: boolean; isApi: boolean }) {
  const { t } = useAppTranslation();
  if (active && ready) return <Badge>{t("plan.selected")}</Badge>;
  if (ready === undefined) return <Spinner size="sm" className="text-muted-foreground" />;
  if (ready) return <Badge variant="secondary">{t(isApi ? "plan.keySaved" : "plan.statusReady")}</Badge>;
  return <Badge variant="outline">{t(isApi ? "plan.keyMissing" : "plan.statusSignIn")}</Badge>;
}
