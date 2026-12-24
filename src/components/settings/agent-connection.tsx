import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { VerticalStepper } from "@/components/ui/stepper";
import { toast } from "sonner";
import { useAppTranslation } from "@/lib/i18n";
import { selectConnection, type AgentProvider } from "./chatgpt-connection";

export function AgentConnectionDialog({ provider, onClose, onConnected }: {
  provider: AgentProvider;
  onClose: () => void;
  onConnected?: () => void;
}) {
  const { t } = useAppTranslation();
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [phase, setPhase] = useState<"ready" | "installing" | "connecting" | "done">("ready");
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // For a computer where the browser cannot return to Claude Code: a code is pasted into its own window.
  const [pastesCode, setPastesCode] = useState(false);
  const switching = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    void invoke<boolean>("agent_installed", { provider })
      .then(async value => {
        if (!mounted.current) return;
        if (value) {
          const ready = await invoke<boolean>("agent_status", { provider }).catch(() => false);
          if (!mounted.current) return;
          setSignedIn(ready);
        }
        setInstalled(value);
      })
      .catch(() => { if (mounted.current) setError("plan.agentConnectionFailed"); });
    return () => { mounted.current = false; };
  }, [provider]);

  const connect = async () => {
    setError(null);
    let isInstalling = !installed;
    let completed = false;
    try {
      if (!installed) {
        setPhase("installing");
        await invoke("agent_install", { provider });
        // Someone who used the official app before may still be signed in.
        const ready = await invoke<boolean>("agent_status", { provider }).catch(() => false);
        setInstalled(true);
        isInstalling = false;
        if (ready) {
          completed = true;
          setSignedIn(true);
          setPhase("done");
          return;
        }
      }
      setPhase("connecting");
      await invoke("agent_connect", { provider, deviceCode: false, hint: pastesCode ? t("plan.claudePasteHint") : undefined });
      completed = true;
      setSignedIn(true);
      setPhase("done");
    } catch (reason) {
      if (switching.current) switching.current = false;
      else if (reason === "agent_cancelled") onClose();
      else setError(isInstalling || reason === "agent_install_failed" ? "plan.installFailed"
        : provider === "claude" ? "plan.claudeLoginFailed" : "plan.agentConnectionFailed");
    } finally {
      if (!completed) setPhase("ready");
    }
  };

  const canPasteCode = provider === "claude" && !pastesCode && navigator.userAgent.includes("Windows");
  const useCode = () => {
    setPastesCode(true);
    setError(null);
    if (phase === "connecting") {
      switching.current = true;
      void invoke("agent_cancel", { connection: true });
    }
  };
  const failure = error && <p role="alert" className="text-destructive">{t(error)}</p>;

  return (
    <Dialog open onOpenChange={open => { if (!open && (phase === "ready" || phase === "done")) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t({agy:"plan.agyConnect", claude:"plan.claudeConnect"}[provider])}</DialogTitle>
          <DialogDescription>
            {t({agy:"plan.agyDescription", claude:"plan.claudeSetup"}[provider])}
          </DialogDescription>
        </DialogHeader>
        <VerticalStepper steps={[
          {
            title: t("plan.installStep"),
            state: installed ? "done" : phase === "installing" || (installed === null && !error) ? "busy" : error ? "error" : "current",
            content: installed === false && (phase === "installing" ? <p role="status">{t("plan.installing")}</p>
              : error ? failure : <p>{t("plan.installConsent")}</p>),
          },
          {
            title: t(pastesCode ? "plan.claudeCopyCode" : "plan.loginStep"),
            state: signedIn ? "done" : !installed ? "upcoming" : phase === "connecting" ? (pastesCode ? "todo" : "busy") : error ? "error" : "current",
            content: installed && !signedIn && <>
              {phase === "connecting" && (pastesCode
                ? <p>
                  {t("plan.claudeNoBrowser")}{" "}
                  <Button variant="link" className="h-auto p-0" onClick={() => { void invoke("claude_open_login").catch(() => toast.error(t("plan.claudeLoginFailed"))); }}>
                    {t("plan.claudeOpenLogin")}
                  </Button>
                </p>
                : <p role="status">{t("plan.waiting")}</p>)}
              {canPasteCode && (phase === "connecting" || error) && <p>
                {t("plan.claudeTrouble")}{" "}
                <Button variant="link" className="h-auto p-0" onClick={useCode}>{t("plan.claudeOtherWay")}</Button>
              </p>}
              {pastesCode && phase === "ready" && !error && <p>{t("plan.claudeWindowNotice")}</p>}
              {error && failure}
            </>,
          },
          ...(pastesCode ? [{
            title: t("plan.claudePasteCode"),
            state: signedIn ? "done" as const : phase === "connecting" ? "todo" as const : "upcoming" as const,
            content: phase === "connecting" && <>
              <p>{t("plan.claudePasteHow")}</p>
              <p role="status" className="flex items-center gap-2"><Spinner size="sm" />{t("plan.claudeCodeWaiting")}</p>
            </>,
          }] : []),
          { title: t(signedIn ? "plan.readyDone" : "plan.readyStep"), state: signedIn ? "done" : "upcoming" },
        ]} />
        <DialogFooter>
          {phase === "ready" && installed !== null && !signedIn && (
            <Button onClick={() => { void connect(); }}>{t(installed ? (pastesCode ? "plan.claudeOpenWindow" : "plan.browserSignIn") : "plan.installConnect")}</Button>
          )}
          {signedIn && (phase === "ready" || phase === "done") && (
            <Button onClick={() => { selectConnection(provider); onConnected?.(); onClose(); }}>{t("plan.done")}</Button>
          )}
          {phase === "connecting" && (
            <Button variant="outline" onClick={() => { void invoke("agent_cancel", { connection: true }); }}>{t("plan.cancel")}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
