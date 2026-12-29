/** Logi Options+ writes its own settings to the same devices, over what this app has set. */
import { execFile } from 'node:child_process';

/** Its agent is the part that talks to devices; the updater and app broker can stay running. */
const AGENT = 'logioptionsplus_agent.exe';

/** Whether `tasklist /FO CSV /NH` lists the agent. With no match it prints a sentence instead. */
export const listsAgent = (output: string) => output.toLowerCase().includes(`"${AGENT}"`);

export function optionsPlusRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('tasklist', ['/FI', `IMAGENAME eq ${AGENT}`, '/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 5000 },
      (error, stdout) => resolve(!error && listsAgent(stdout)));
  });
}

/** Its processes that belong to the user. The updater is a system service, which only an administrator can stop. */
const OWN = [AGENT, 'logioptionsplus_appbroker.exe', 'LogiPluginService.exe', 'LogiPluginServiceExt.exe'];

/** Ends Options+. Resolves to whether its agent is gone. */
export async function quitOptionsPlus(): Promise<boolean> {
  await new Promise<void>((resolve) => {
    // It reports an error when any one is missing or refused, so what counts is what is left.
    execFile('taskkill', ['/F', ...OWN.flatMap((name) => ['/IM', name])], { windowsHide: true, timeout: 10_000 }, () => resolve());
  });
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return !(await optionsPlusRunning());
}
