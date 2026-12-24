import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { AgentConnectionDialog } from "@/components/settings/agent-connection";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@/lib/i18n", () => ({ useAppTranslation: () => ({ t: (key: string) => key }) }));

beforeEach(() => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Windows");
});

it("skips the sign-in when the official app is still signed in after installing it", async () => {
  invoke.mockReset();
  invoke.mockImplementation((command: string) => Promise.resolve(command === "agent_status"));
  render(<AgentConnectionDialog provider="agy" onClose={vi.fn()} />);
  fireEvent.click(await screen.findByText("plan.installConnect"));
  await screen.findByText("plan.readyDone");
  expect(invoke).not.toHaveBeenCalledWith("agent_connect", expect.anything());
});

it("signs in to Claude through the browser alone, and explains the window before opening it", async () => {
  invoke.mockReset();
  let fail: (reason: string) => void = () => {};
  invoke.mockImplementation((command: string) => {
    if (command === "agent_installed") return Promise.resolve(true);
    if (command === "agent_connect") return new Promise((_, reject) => { fail = reject; });
    if (command === "agent_cancel") fail("agent_cancelled");
    return Promise.resolve(false);
  });
  const attempts = () => invoke.mock.calls.filter(([command]) => command === "agent_connect").map(([, args]) => args.hint);
  const onClose = vi.fn();
  render(<AgentConnectionDialog provider="claude" onClose={onClose} />);

  fireEvent.click(await screen.findByText("plan.browserSignIn"));
  await screen.findByText("plan.waiting");
  expect(screen.queryByText("plan.claudePasteCode")).toBeNull();

  fireEvent.click(screen.getByText("plan.claudeOtherWay"));
  await screen.findByText("plan.claudeWindowNotice");
  expect(attempts()).toEqual([undefined]);
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.click(await screen.findByText("plan.claudeOpenWindow"));
  await screen.findByText("plan.claudePasteHow");
  expect(attempts()).toEqual([undefined, "plan.claudePasteHint"]);

  fail("claude_browser_login_failed");
  await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("plan.claudeLoginFailed"));
  expect(screen.getByText("plan.claudeOpenWindow")).toBeTruthy();
});
